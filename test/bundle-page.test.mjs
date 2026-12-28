/* THE BUNDLE REPORT'S TWO PAGES (handbook Part 268): public/mod/bundle.js (the accountants' screen) and the card at the end of public/mod/advance.js (the request card on the Advance request
   screen) are RUN here in an empty window against stand-ins for the core page's helpers, with the REAL answers of the real portal door (test/bundle.test.mjs holds the server's side).

     "Advance request also requests minutes/MB/both, routed to accountants' own Bundle Report tab (served/not-served tick); shows minutes usage (as Ripoti does) and the month's
      top-5 app MB usage; auto-rejects an MB request when the #1 app is Instagram/Telegram/Facebook/TikTok."            -- the owner, 12 Dec 2026, the tasking, item 22

   What is held:
     THE REPORT: opening it asks the server ONCE; the head has the figures, the pills (inline handlers: a repaint cannot lose them) and the owner's list of apps; a pill shows its rows from
       what was already answered, asking nothing; a row opens the person's talk minutes, the apps and the buttons the server's word allows (none for a view-only code), a dash where nothing is
       known; the three decisions say what they did, are not sent without the reason the refusal needs, and say NOT saved when the server refuses; a table that is not there is told and no row opens;
       everything a name, a note or an app says is drawn as TEXT.
     THE CARD: asked beside the unchanged advance screen and drawn under it; it keeps what was typed through a repaint (every control is an inline handler); it reads the phone only inside the
       installed app, after the screen is drawn and only for an MB request; the phone's apps go with an MB request and what became of each request is kept on the card; a late answer never paints
       over another screen.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { fakeDb } from './fake-db.mjs';
import { findWords, STAFF_WORDS, DATA_WORDS } from './staff-words.mjs';
import { CARDS } from '../api/_lib/claudian-cards-data.js';
import { FAQ } from '../api/_lib/claudian-faq.js';
import { GLOSSARY } from '../api/_lib/claudian-knowledge.js';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPORT_SRC = fs.readFileSync(path.join(ROOT, 'public/mod/bundle.js'), 'utf8');
const ADV_SRC = fs.readFileSync(path.join(ROOT, 'public/mod/advance.js'), 'utf8');
const require = createRequire(import.meta.url);

const NOW = Date.parse('2026-12-21T09:00:00Z');
const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MONTH_START = Date.parse('2026-11-30T21:00:00Z');
const iso = ms => new Date(ms).toISOString();
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); };

const F1 = 'DFO/005/2026', F2 = 'DFO/006/2026', M1 = 'DMN/003/2026';
const TEAMCODE = 'KON 123';
const book = (over = {}) => ({
  settings: [],
  teams: [{ team: 'KONGOWE', zone: 'DAR EAST', gmo: 'DEMO GMO ONE', team_code: TEAMCODE }, { team: 'UYOLE', zone: 'MBEYA', gmo: 'DEMO GMO FAR', team_code: 'UYO 456' }, { team: 'NOZONE', zone: null, gmo: null, team_code: 'NOZ 789' }],
  roles: [{ role: 'FIELD OFFICER', tabs: ['advreq'], approver_role: 'GMO' }, { role: 'MANAGER', tabs: ['advreq'], approver_role: 'GMO' }],
  access_codes: [],
  staff_registry: [
    { id: F1, name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', status: 'Active' },
    { id: F2, name: 'DEMO OFFICER <B>TWO</B>', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', status: 'Active' },
    { id: M1, name: 'DEMO MANAGER ONE', role: 'Manager - KONGOWE', zone: 'DAR EAST', status: 'Active' },
  ],
  call_users: [{ user_id: 'U1', name: 'DEMO OFFICER ONE', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev1', phone: '711000111', staff_id: F1, active: true },
    { user_id: 'U2', name: 'DEMO OFFICER <B>TWO</B>', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev2', phone: '711000222', staff_id: F2, active: true }],
  call_agents: [], advance_requests: [], bundle_requests: [], audit_log: [], ...over,
});
const FO = { code: TEAMCODE, name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['advreq'], teamCode: true };
const VIEWFO = { ...FO, readOnly: true };
const MGR = { code: 'ZQ-MU-1103', name: 'DEMO MANAGER TWO', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'] };
const ACC = { code: 'ZQ-A1-3301', name: 'DEMO ACCOUNTANT ONE', role: 'ACCOUNTANT', teams: ['KONGOWE'], tabs: ['bundle'] };
const ACC_VIEW = { ...ACC, code: 'ZQ-VW-3306', name: 'THE VIEWER', teams: null, readOnly: true };
const ACC_NOZ = { ...ACC, code: 'ZQ-A4-3304', name: 'DEMO ACCOUNTANT FOUR', teams: ['NOZONE'] };
const BOARD = () => ({ w: [{ name: 'DEMO OFFICER ONE', dials: 0, calls: 0, duration: 1800, otherDuration: 600, portfolio: 0, nonPortfolio: 0, connected: 0, customers: 0 }], t: [{ name: 'DEMO OFFICER ONE', dials: 0, calls: 0, duration: 600, otherDuration: 60, portfolio: 0, nonPortfolio: 0, connected: 0, customers: 0 }] });
const mkdb = (over = {}, opts = {}) => fakeDb(book(over), { rpc: { call_board_rollup: () => BOARD() }, ...opts });
let seq = 0;
const row = (o = {}) => ({ id: 'R' + (++seq), created_at: iso(NOW - 2 * HOUR), staff_id: F1, staff_name: 'DEMO OFFICER ONE', staff_role: 'Field Officer - KONGOWE', zone: 'DAR EAST', team: 'KONGOWE', kind: 'minutes', amount: 30, note: null,
  asked_by: 'KONGOWE · F.O', asked_role: 'FIELD OFFICER', status: 'open', auto: false, reject_reason: null, decided_by: null, decided_at: null, data_usage: null, top_app: null, top_app_mb: null, ...o });

/** A window with the helpers the core page gives a module, and what the test needs to see. `opts.answer(fn, args)` may say what the server answers; otherwise the real door answers as `user`. */
function load(src, db, user, opts) {
  opts = opts || {};
  const calls = [], toasts = [], drawers = [], renders = [], confirms = [], timers = [], paints = [], bridgeCalls = [];
  const els = {};
  const Fixed = class extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
  const win = {
    S: { args: opts.args || {}, filters: {}, view: opts.view || 'bundle' }, VIEWS: {}, HEAD: '', ONROW: 'unset', Date: Fixed,
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    col: (key, label, kind) => ({ key, label, kind }),
    kpi: (label, value, sub) => '<kpi>' + label + '|' + value + '|' + (sub || '') + '</kpi>',
    eatDt_: v => 'EAT ' + String(v).slice(0, 16).replace('T', ' '),
    today: () => '2026-12-21',
    hcDevice_: () => opts.device === undefined ? 'dev1' : opts.device,
    srv: (fn, args) => {
      calls.push([fn, J(args)]);
      if (opts.answer) { const a = opts.answer(fn, args); if (a !== undefined) return a instanceof Error ? Promise.reject(a) : Promise.resolve(a); }
      return portalApi(db, user, fn, args || {}, NOW);
    },
    toast: (m, bad) => toasts.push([m, !!bad]),
    drawer: h => drawers.push(h), closeDrawer: () => drawers.push('closed'),
    render: o => renders.push(o || {}), paint: k => paints.push(k),
    confirm: m => { confirms.push(m); return opts.confirm === undefined ? true : opts.confirm; },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    document: { getElementById: id => els[id] || null },
  };
  if (opts.bridge) {
    const b = opts.bridge;
    win.androidBridge_ = () => ({
      hasUsageAccess: () => { bridgeCalls.push(['hasUsageAccess']); return b.access; },
      requestUsageAccess: () => { bridgeCalls.push(['requestUsageAccess']); },
      getAppUsage: (s, u, max) => { bridgeCalls.push(['getAppUsage', s, u, max]); return typeof b.usage === 'function' ? b.usage(s, u, max) : JSON.stringify(b.usage); },
    });
  } else if (opts.oldBridge) win.androidBridge_ = () => ({ somethingElse() {} });
  else win.androidBridge_ = () => null;
  vm.createContext(win);
  vm.runInContext(src, win);
  const run = code => vm.runInContext(code, win);
  /** Run every timer that was set (the pause ends), then let the answers arrive. */
  const pause = async () => { for (const t of timers.splice(0)) t.fn(); await settle(); };
  /** Put an element in the "page", as it is after a draw: a later redraw writes its outerHTML. */
  const mount = id => { els[id] = { id, outerHTML: '' }; return els[id]; };
  /** Run an element's inline handler, as the browser would, with `this` being an element that holds `value`. */
  const fire = (html, id, attr, value) => {
    const tag = new RegExp('<[a-z]+\\b[^>]*\\bid="' + id + '"[^>]*>').exec(html);
    assert.ok(tag, 'no element ' + id + ' in the html');
    const h = new RegExp('\\b' + attr + '="([^"]*)"').exec(tag[0]);
    assert.ok(h, id + ' has no inline ' + attr);
    win.__el = { value };
    return run('(function(){ ' + h[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&') + ' }).call(__el)');
  };
  return { win, calls, toasts, drawers, renders, confirms, timers, paints, bridgeCalls, els, pause, mount, fire, run };
}
const lastDrawer = h => h.drawers.filter(d => d !== 'closed').pop();

/* ============================ THE ACCOUNTANTS' SCREEN ============================ */

const REQUESTS = () => [
  row({ id: 'a1' }),
  row({ id: 'a2', kind: 'mb', amount: 0, staff_id: F2, staff_name: 'DEMO OFFICER <B>TWO</B>', note: 'for <i>the</i> field', created_at: iso(NOW - 3 * HOUR),
    data_usage: { since: MONTH_START, until: NOW - 5 * MIN, total: 4570, week: { since: NOW - 7 * DAY, until: NOW - 5 * MIN, total: 1234 }, apps: [{ app: 'WhatsApp <b>x</b>', pkg: 'com.w', mb: 3200 }, { app: 'Chrome', pkg: 'com.c', mb: 700 }] }, top_app: 'WhatsApp <b>x</b>', top_app_mb: 3200 }),
  row({ id: 'a3', status: 'served', decided_by: 'DEMO ACCOUNTANT ONE', decided_at: iso(NOW - HOUR), staff_id: M1, staff_name: 'DEMO MANAGER ONE', staff_role: 'Manager - KONGOWE', created_at: iso(NOW - DAY) }),
  row({ id: 'a4', status: 'rejected', auto: true, reject_reason: 'The app that used the most data is Instagram', decided_by: 'MFUMO / SYSTEM', decided_at: iso(NOW - 2 * DAY), kind: 'mb', amount: 800, staff_id: F2, staff_name: 'DEMO OFFICER <B>TWO</B>', created_at: iso(NOW - 2 * DAY),
    top_app: 'Instagram', top_app_mb: 3200, data_usage: { since: MONTH_START, until: NOW - 2 * DAY, total: 3300, apps: [{ app: 'Instagram', pkg: 'com.i', mb: 3200 }] } }),
  row({ id: 'a5', status: 'rejected', reject_reason: 'wrong number', decided_by: 'DEMO ACCOUNTANT ONE', decided_at: iso(NOW - 3 * DAY), created_at: iso(NOW - 3 * DAY), staff_id: M1, staff_name: 'DEMO MANAGER ONE', staff_role: 'Manager - KONGOWE' }),
];

test('BOTH PAGES ARE PLAIN ES5 (the Android app\'s older web views read them) and define the screen and its helpers', () => {
  require('acorn').parse(REPORT_SRC, { ecmaVersion: 5 });
  require('acorn').parse(ADV_SRC, { ecmaVersion: 5 });
  const r = load(REPORT_SRC, mkdb(), ACC);
  assert.equal(typeof r.win.VIEWS.bundle, 'function');
  for (const f of ['bnRows_', 'bnPills_', 'bnDraw_', 'bnFilter_', 'bnRow_', 'bnServe_', 'bnReject_', 'bnReopen_']) assert.equal(r.run('typeof ' + f), 'function', f);
  const c = load(ADV_SRC, mkdb(), FO, { view: 'advreq' });
  assert.equal(typeof c.win.VIEWS.advreq, 'function');
  for (const f of ['bnrCard_', 'bnrSend_', 'bnrKind_', 'bnrRedraw_', 'bnrSoon_', 'bnrProbe_', 'bnrRead_', 'bnrGrant_', 'bnrRecheck_', 'bnrUsageHtml_', 'bnrResultHtml_', 'bnrMineHtml_']) assert.equal(c.run('typeof ' + f), 'function', f);
});

test('OPENING THE REPORT asks the server ONCE; the head has the figures, the pills (inline) and the owner\'s list; the rows are the open requests and the pills show the others with no new ask', async () => {
  const h = load(REPORT_SRC, mkdb({ bundle_requests: REQUESTS() }), ACC);
  await h.win.VIEWS.bundle();
  assert.deepEqual(h.calls.map(c => c[0]), ['bundleList'], 'one request and no other'); assert.deepEqual(h.calls[0][1], {});
  const head = h.win.HEAD;
  assert.match(head, /<kpi>Haijahudumiwa \/ Not served\|2\|maombi \/ requests<\/kpi>/);
  assert.match(head, /<kpi>Maombi ya dakika \/ Minute requests\|1\|/); assert.match(head, /<kpi>Maombi ya MB \/ MB requests\|1\|/);
  assert.match(head, /<kpi>Zimehudumiwa \/ Served\|1\|siku 45 \/ last 45 days<\/kpi>/); assert.match(head, /<kpi>Zimekataliwa \/ Refused\|2\|/);
  for (const [k, label, n] of [['open', 'Haijahudumiwa / Not served', 2], ['served', 'Imehudumiwa / Served', 1], ['rejected', 'Imekataliwa / Refused', 2], ['all', 'Zote / All', 5]]) {
    assert.ok(head.includes('onclick="return bnFilter_(\'' + k + '\')"') && head.includes(label + ' (' + n + ')'), 'the pill ' + k);
  }
  assert.match(head, /Programu zinazokataza ombi la MB \/ Apps that refuse an MB request: <b>Instagram, Telegram, Facebook, TikTok<\/b>/);
  assert.ok(!/undefined|NaN|\bnull\b/.test(head), 'no stray word in the head');
  assert.deepEqual(h.win.S.rows.map(r => r.id), ['a1', 'a2'], 'the open ones, newest first');
  assert.equal(typeof h.win.ONROW, 'function'); assert.equal(h.win.ONROW.name, 'bnRow_');
  const cols = h.win.S.cols;
  assert.deepEqual(J(cols.map(c => c.key)), ['at', 'name', 'kind', 'talkWeek', 'talkPfPct', 'weekMb', 'status', 'role', 'zone', 'topApp', 'monthMb', 'talkToday', 'note']);
  for (const k of ['talkWeek', 'talkPfPct', 'weekMb', 'monthMb', 'talkToday']) assert.equal(cols.find(c => c.key === k).total, false, k + ' is a person\'s figure and is never added up');
  const one_ = h.win.S.rows.find(r => r.id === 'a1');
  assert.deepEqual([one_.talkWeek, one_.talkPfPct, one_.weekMb], [40, 75, null], 'seven days of talk, the portfolio share, and no data read for this one');
  assert.equal(h.win.S.rows.find(r => r.id === 'a2').weekMb, 1234);
  for (const r of h.win.S.rows) for (const c of cols) if (c.get) assert.doesNotThrow(() => c.get(r), c.key);
  const two = h.win.S.rows.find(r => r.id === 'a2');
  assert.equal(cols.find(c => c.key === 'topApp').get(two), 'WhatsApp <b>x</b> (3,200 MB)'); assert.equal(cols.find(c => c.key === 'kind').get(two), 'MB');
  assert.equal(cols.find(c => c.key === 'status').get(two), '⬜ Haijahudumiwa / Not served', 'the words are the server\'s');
  assert.match(h.win.S.foot, /5 maombi \/ requests/);
  // a pill: the rows change, nothing is asked, the screen is painted again keeping the scroll
  h.win.bnFilter_('rejected');
  assert.deepEqual(h.win.S.rows.map(r => r.id).sort(), ['a4', 'a5']); assert.deepEqual(h.paints, [true]); assert.equal(h.calls.length, 1, 'no new ask');
  h.win.bnFilter_('all'); assert.equal(h.win.S.rows.length, 5);
  h.win.bnFilter_('served'); assert.deepEqual(h.win.S.rows.map(r => r.id), ['a3']);
  assert.match(h.win.HEAD, /class="btn sm" type="button" onclick="return bnFilter_\('served'\)"/, 'the chosen pill is the filled one');
});

test('A ROW OPENS THE PERSON: talk minutes with a dash where nothing is known, the apps, and the buttons the status allows; names, notes and apps are drawn as TEXT', async () => {
  const h = load(REPORT_SRC, mkdb({ bundle_requests: REQUESTS() }), ACC);
  await h.win.VIEWS.bundle();
  h.win.bnFilter_('all');
  const open = id => { h.win.ONROW(h.win.S.rows.find(r => r.id === id)); return lastDrawer(h); };
  const one = open('a1');
  assert.match(one, /<h3>DEMO OFFICER ONE<\/h3>/);
  assert.match(one, /<div class="sub">Dakika \/ Minutes · 30 dakika \/ min<\/div>/, 'a request made with an amount keeps saying it');
  assert.match(one, /Matumizi ya siku 7 zilizopita \/ Usage in the last 7 days/);
  assert.match(one, /<span>Dakika za maongezi \/ Talk minutes<\/span><b>40<\/b>/); assert.match(one, /<span>Za wateja wa portfolio \/ To portfolio customers<\/span><b>30 \(75%\)<\/b>/);
  assert.match(one, /<span>Data ya simu \/ Mobile data<\/span><b>—<\/b>/); assert.match(one, /<span>Dakika za leo \/ Minutes today<\/span><b>11<\/b>/);
  assert.match(one, /Hakuna data ya matumizi iliyosomwa kwenye simu/, 'a request that carried no usage says so');
  assert.match(one, /onclick="return bnServe_\('a1', true\)">✅ Weka alama ya imehudumiwa \/ Tick as served<\/button>/);
  assert.match(one, /id="bnWhy"/); assert.match(one, /onclick="return bnReject_\('a1'\)">⛔ Kataa ombi \/ Refuse the request<\/button>/);
  const two = open('a2');
  assert.ok(!/<B>TWO<\/B>|<i>the<\/i>|<b>x<\/b>/.test(two), 'what a person typed is text, never markup');
  assert.ok(two.includes('DEMO OFFICER &lt;B&gt;TWO&lt;/B&gt;') && two.includes('for &lt;i&gt;the&lt;/i&gt; field') && two.includes('WhatsApp &lt;b&gt;x&lt;/b&gt;'));
  assert.match(two, /<td>Chrome<\/td><td>700<\/td>/); assert.match(two, /<b>4,570 MB<\/b> · ilisomwa \/ read EAT 2026-12-21 08:55 EAT/);
  assert.match(two, /<div class="sub">MB<\/div>/, 'a new request says no amount');
  assert.match(two, /<span>Data ya simu \/ Mobile data<\/span><b>1,234 MB<\/b>/, 'seven days of data beside the month\'s');
  assert.match(two, /<span>Dakika za maongezi \/ Talk minutes<\/span><b>—<\/b>/, 'the board does not hold this name: a dash');
  const served = open('a3');
  assert.match(served, /Aliyeamua \/ Decided by<\/span><b>DEMO ACCOUNTANT ONE · EAT 2026-12-21 08:00 EAT<\/b>/);
  assert.match(served, /bnServe_\('a3', false\)">Ondoa alama ya imehudumiwa \/ Take the tick off<\/button>/); assert.ok(!/bnReject_|bnWhy/.test(served));
  const sys = open('a4');
  assert.match(sys, /⛔ Imekataliwa na mfumo \/ Refused by the system/); assert.match(sys, /Sababu \/ Reason<\/span><b>The app that used the most data is Instagram<\/b>/);
  assert.match(sys, /bnReopen_\('a4'\)">Fungua tena \/ Open it again<\/button>/, 'the system\'s own refusal can be opened again');
  assert.match(open('a5'), /bnReopen_\('a5'\)/);
  for (const d of h.drawers) if (d !== 'closed') assert.ok(!/undefined|NaN|\bnull\b/.test(d), 'no stray word in a drawer');
});

test('A VIEW-ONLY CODE IS HANDED NO BUTTON; A TABLE THAT IS NOT THERE IS TOLD, NAMING THE FILE, AND NO ROW OPENS; A VIEWER WITH NO ZONE IS TOLD AND SEES NOTHING', async () => {
  const v = load(REPORT_SRC, mkdb({ bundle_requests: REQUESTS() }), ACC_VIEW);
  await v.win.VIEWS.bundle(); v.win.bnFilter_('all');
  for (const r of v.win.S.rows) { v.win.ONROW(r); assert.ok(!/bnServe_|bnReject_|bnReopen_|bnWhy/.test(lastDrawer(v)), r.id + ': a view-only code decides nothing'); }
  assert.equal(v.win.S.rows.length, 5, 'but it reads them');
  const m = load(REPORT_SRC, mkdb({}, { missingTables: ['bundle_requests'] }), ACC);
  await m.win.VIEWS.bundle();
  assert.match(m.win.HEAD, /db\/RUN-ME-130-bundle-requests\.sql/); assert.ok(!/bnFilter_/.test(m.win.HEAD), 'no pills'); assert.equal(m.win.ONROW, null, 'no row opens');
  const nz = load(REPORT_SRC, mkdb({ bundle_requests: REQUESTS() }), ACC_NOZ);
  await nz.win.VIEWS.bundle();
  assert.match(nz.win.HEAD, /carry no zone/); assert.deepEqual(nz.win.S.rows, []);
});

test('A BOARD THAT CANNOT BE READ IS SAID ON THE SCREEN, and the minutes are dashes', async () => {
  const warn = console.warn; console.warn = () => {};
  try {
    const h = load(REPORT_SRC, mkdb({ bundle_requests: REQUESTS() }, { rpc: { call_board_rollup: null } }), ACC);
    await h.win.VIEWS.bundle();
    assert.match(h.win.HEAD, /Dakika za maongezi hazipatikani sasa.*Talk minutes cannot be read right now/s);
    h.win.ONROW(h.win.S.rows[0]); assert.match(lastDrawer(h), /<span>Dakika za leo \/ Minutes today<\/span><b>—<\/b>/);
    assert.match(lastDrawer(h), /<span>Dakika za maongezi \/ Talk minutes<\/span><b>—<\/b>/);
  } finally { console.warn = warn; }
});

test('THE THREE DECISIONS SAY WHAT THEY DID: sent with the row\'s key, closing the drawer and drawing the screen again; a refusal needs three characters and a yes, and says NOT saved when the server refuses', async () => {
  const db = mkdb({ bundle_requests: REQUESTS() });
  const h = load(REPORT_SRC, db, ACC);
  await h.win.VIEWS.bundle(); h.calls.length = 0;
  h.win.bnServe_('a1', true); await settle();
  assert.deepEqual(h.calls, [['bundleServe', { key: 'a1', served: true }]]);
  assert.deepEqual(h.toasts.pop(), ['Imewekwa alama ya imehudumiwa. / Ticked as served.', false]);
  assert.equal(h.drawers.pop(), 'closed'); assert.deepEqual(J(h.renders.pop()), { force: true });
  assert.equal(db._dump('bundle_requests').find(r => r.id === 'a1').status, 'served');
  h.win.bnServe_('a1', false); await settle();
  assert.deepEqual(h.calls.pop(), ['bundleServe', { key: 'a1', served: false }]); assert.equal(db._dump('bundle_requests').find(r => r.id === 'a1').status, 'open');
  // a refusal: no reason, no ask
  h.calls.length = 0; h.toasts.length = 0;
  h.mount('bnWhy');
  for (const why of ['', 'ab', '   x ']) { h.els.bnWhy.value = why; assert.equal(h.win.bnReject_('a1'), false); }
  assert.equal(h.calls.length, 0, 'nothing is sent without a reason of three characters'); assert.equal(h.toasts.length, 3); assert.ok(h.toasts.every(t => t[1] === true));
  assert.equal(h.confirms.length, 0, 'and nobody is asked to confirm');
  h.els.bnWhy.value = 'wrong number';
  const no = load(REPORT_SRC, db, ACC, { confirm: false }); await no.win.VIEWS.bundle(); no.calls.length = 0; no.mount('bnWhy').value = 'wrong number';
  no.win.bnReject_('a1'); await settle(); assert.equal(no.calls.length, 0, 'a no on the confirmation sends nothing'); assert.match(no.confirms[0], /Kataa ombi hili\?.*Refuse this request\?/);
  h.win.bnReject_('a1'); await settle();
  assert.deepEqual(h.calls, [['bundleReject', { key: 'a1', reason: 'wrong number' }]]); assert.deepEqual(h.toasts.pop(), ['Ombi limekataliwa. / The request is refused.', false]);
  assert.deepEqual([db._dump('bundle_requests').find(r => r.id === 'a1').status, db._dump('bundle_requests').find(r => r.id === 'a1').reject_reason], ['rejected', 'wrong number']);
  h.win.bnReopen_('a1'); await settle();
  assert.deepEqual(h.calls.pop(), ['bundleReopen', { key: 'a1' }]); assert.deepEqual(h.toasts.pop(), ['Ombi limefunguliwa tena. / The request is open again.', false]);
  assert.equal(db._dump('bundle_requests').find(r => r.id === 'a1').status, 'open');
  // the server says no: NOT saved, and the screen is not redrawn as if it had worked
  h.renders.length = 0; h.toasts.length = 0;
  h.win.bnServe_('a3', true); await settle();
  assert.equal(h.toasts.length, 1); assert.equal(h.toasts[0][1], true); assert.match(h.toasts[0][0], /^Haikuhifadhiwa \/ NOT saved: .*already changed/);
  assert.deepEqual(J(h.renders), []);
});

/* ============================ THE REQUEST CARD ============================ */

/** The advance screen as the core page leaves it: the original screen is stood in for (it is held byte for byte by test/advance-own-profile.test.mjs), the wrapper is the code under test. */
async function openCard(h) {
  h.run("advReqBase_ = function(){ HEAD = '<div id=\"base\">THE ADVANCE FORM</div>'; return Promise.resolve(); }");
  await h.win.VIEWS.advreq();
  return h.win.HEAD;
}
const cardOf = head => head.slice(head.indexOf('<div class="card" id="bnrHost"'));

test('THE CARD IS ASKED BESIDE THE UNCHANGED SCREEN AND DRAWN UNDER IT: one more ask for the same person, HEAD is the screen and then the card, and the screen\'s own head is kept apart for a redraw', async () => {
  const db = mkdb({ bundle_requests: [row({ id: 'm1', kind: 'mb', amount: 400, status: 'served', decided_by: 'DEMO ACCOUNTANT ONE', created_at: iso(NOW - DAY) }), row({ id: 'm2', created_at: iso(NOW - HOUR) }),
    row({ id: 'm3', kind: 'mb', amount: 250, status: 'rejected', reject_reason: 'DEMO REASON <b>x</b>', created_at: iso(NOW - 2 * DAY) }),
    row({ id: 'm4', kind: 'mb', amount: 600, status: 'rejected', auto: true, reject_reason: 'DEMO REASON OF THE SYSTEM', created_at: iso(NOW - 3 * DAY) })] });
  const h = load(ADV_SRC, db, FO, { view: 'advreq', args: { staffId: 'IGNORED' } });
  const head = await openCard(h);
  assert.deepEqual(h.calls, [['bundleMine', { staffId: 'IGNORED', staffName: '', dev: 'dev1' }]], 'one more ask, the same three words the form is asked with');
  assert.ok(head.startsWith('<div id="base">THE ADVANCE FORM</div><div class="card" id="bnrHost"'), 'the screen first, the card last');
  assert.equal(h.win.S.bnrBase, '<div id="base">THE ADVANCE FORM</div>');
  const card = cardOf(head);
  assert.match(card, /📶 Omba dakika au MB \/ Ask for minutes or MB/);
  assert.match(card, /<span>Kwa \/ For<\/span><b>DEMO OFFICER ONE<\/b>/); assert.match(card, /<span>Zone<\/span><span>DAR EAST<\/span>/);
  assert.match(card, /Una ombi ambalo halijahudumiwa: dakika \/ minutes\./, 'the open kind is told');
  assert.match(card, /<select id="bnrKind" onchange="return bnrKind_\(this\.value\)">/); assert.match(card, /<button class="btn w" type="button" onclick="return bnrSend_\(\)">Tuma ombi \/ Send request<\/button>/);
  // two columns that wrap: the request with its day under it, the status with the reason of a refusal under it (handbook Part 298)
  assert.match(card, /Maombi yako ya karibuni \/ Your latest requests/); assert.match(card, /<th>Ombi \/ Request<\/th><th>Hali \/ Status<\/th><\/tr><\/thead>/);
  const TD = '<td style="white-space:normal;vertical-align:top">';
  assert.ok(card.includes(TD + '<b>400 MB</b><div class="fldnote">EAT '), 'the request and its day');
  assert.ok(card.includes('</div></td>' + TD + '✅ Imehudumiwa / Served</td></tr>'), 'its status');
  assert.ok(card.includes(TD + '<b>30 dakika / minutes</b>'), 'minutes read as minutes');
  assert.ok(card.includes('<div class="fldnote">DEMO REASON &lt;b&gt;x&lt;/b&gt;</div></td></tr>'), 'the reason of a refusal is under its status, as text');
  assert.ok(!card.includes('OF THE SYSTEM') && card.includes('<div class="fldnote">Ombi la MB limekataliwa. Wasiliana na wahasibu. / The MB request was refused. Please see the accountants.</div>'), 'a refusal the system made says only that it was refused');
  assert.ok(!/type="number"|bnrMin|bnrMbIn|hadi \/ up to/.test(card), 'no amount is typed (the owner, 23 Dec 2026)');
  assert.ok(!/undefined|NaN|\bnull\b/.test(card), 'no stray word');
  // every control is an inline handler: nothing is wired once and lost by a repaint
  for (const id of ['bnrKind', 'bnrNote']) assert.ok(new RegExp('id="' + id + '"[^>]*\\bon(change|input)=').test(card), id + ' is inline');
});

test('A SECOND LOAD OF THE SCREEN DRAWS ONE CARD: a tap on the refresh button or the menu while the first load is still coming leaves the card once, and an older answer that arrives last changes nothing (handbook Part 298)', async () => {
  const waiting = [];
  const h = load(ADV_SRC, mkdb(), FO, { view: 'advreq', answer: fn => fn === 'bundleMine' ? new Promise(r => waiting.push(r)) : undefined });
  // the form of each load is built at once; the card's own answer is slower, as it is on a phone line
  h.run("advReqBase_ = function(){ return Promise.resolve().then(function(){ HEAD = '<div id=\"base\">FORM</div>'; }); };");
  const load_ = async () => { h.win.S.rid = (h.win.S.rid || 0) + 1; const p = h.win.VIEWS.advreq(); await settle(); return p; };
  const start = () => { h.win.S.rid = (h.win.S.rid || 0) + 1; return h.win.VIEWS.advreq(); };
  const answer = name => ({ ready: true, who: { name, id: 'DEMO/1', role: 'FIELD OFFICER', zone: 'DAR EAST' }, canAsk: true, limits: {}, open: {}, mine: [], social: [] });
  const cards = () => (h.win.HEAD.match(/id="bnrHost"/g) || []).length;
  // the older answer first
  const first = start(); await settle(); const second = start(); await settle();
  assert.equal(waiting.length, 2);
  waiting[0](answer('DEMO OLDER LOAD')); await first;
  waiting[1](answer('DEMO NEWER LOAD')); await second;
  assert.equal(cards(), 1, 'one card');
  assert.ok(h.win.HEAD.includes('DEMO NEWER LOAD') && !h.win.HEAD.includes('DEMO OLDER LOAD'));
  // the older answer last
  const third = start(); await settle(); const fourth = start(); await settle();
  waiting[3](answer('DEMO FOURTH LOAD')); await fourth;
  waiting[2](answer('DEMO THIRD LOAD')); await third;
  assert.equal(cards(), 1, 'one card');
  assert.ok(h.win.HEAD.includes('DEMO FOURTH LOAD') && !h.win.HEAD.includes('DEMO THIRD LOAD'), 'the older answer writes nothing');
  assert.equal(h.run('BNR_.d.who.name'), 'DEMO FOURTH LOAD', 'nor does it change who the card would send for');
});

test('WHAT WAS TYPED SURVIVES A REPAINT: the note writes into the card\'s own state, the card drawn again shows it, and changing the kind keeps it', async () => {
  const h = load(ADV_SRC, mkdb(), FO, { view: 'advreq' });
  let head = await openCard(h);
  h.fire(cardOf(head), 'bnrNote', 'oninput', 'for the "field" <b>work</b>');
  h.mount('bnrHost');
  h.fire(cardOf(head), 'bnrKind', 'onchange', 'both');
  head = h.win.HEAD;
  assert.match(head, /<option value="both" selected>/); assert.ok(!/type="number"/.test(cardOf(head)), 'no box for an amount, whatever is asked');
  assert.ok(head.includes('value="for the &quot;field&quot; &lt;b&gt;work&lt;/b&gt;"'), 'a note is text in an attribute');
  assert.ok(h.els.bnrHost.outerHTML.startsWith('<div class="card" id="bnrHost"') && h.els.bnrHost.outerHTML.includes('value="for the'), 'the card on the page is drawn again where it stands');
  h.fire(cardOf(head), 'bnrKind', 'onchange', 'mb');
  assert.match(h.win.HEAD, /<option value="mb" selected>/);
  h.fire(cardOf(h.win.HEAD), 'bnrKind', 'onchange', 'nonsense');
  assert.match(h.win.HEAD, /<option value="minutes" selected>/, 'a kind the page does not know is minutes');
});

test('A LATE ANSWER NEVER PAINTS OVER ANOTHER SCREEN: when the screen is no longer the Advance request, the redraw touches nothing', async () => {
  const h = load(ADV_SRC, mkdb(), FO, { view: 'advreq' });
  await openCard(h); h.mount('bnrHost');
  const before = h.win.HEAD;
  h.win.S.view = 'dashboard'; h.win.HEAD = '<div>ANOTHER SCREEN</div>';
  h.run('bnrKind_("both")');
  assert.equal(h.win.HEAD, '<div>ANOTHER SCREEN</div>', 'the other screen\'s head is left alone'); assert.equal(h.els.bnrHost.outerHTML, '', 'and nothing on the page was written');
  assert.ok(before.includes('bnrHost'));
});

test('A CARD THAT CANNOT BE HAD SAYS SO ON ITSELF AND THE SCREEN IS NOT MOVED: a failed ask, a table that is not there, a view-only code', async () => {
  const bad = load(ADV_SRC, mkdb(), FO, { view: 'advreq', answer: fn => (fn === 'bundleMine' ? new Error('boom') : undefined) });
  const head = await openCard(bad);
  assert.ok(head.startsWith('<div id="base">THE ADVANCE FORM</div>'), 'the screen is as it was'); assert.match(cardOf(head), /Ombi la dakika au MB haliwezi kupakiwa sasa.*cannot be loaded now/s);
  const miss = load(ADV_SRC, mkdb({}, { missingTables: ['bundle_requests'] }), FO, { view: 'advreq' });
  assert.match(cardOf(await openCard(miss)), /db\/RUN-ME-130-bundle-requests\.sql/); assert.ok(!/bnrSend_/.test(cardOf(miss.win.HEAD)), 'no form');
  const view = load(ADV_SRC, mkdb(), VIEWFO, { view: 'advreq' });
  assert.match(cardOf(await openCard(view)), /Msimbo wa kutazama tu hauwezi kuomba/); assert.ok(!/bnrSend_/.test(cardOf(view.win.HEAD)));
});

/* THE OWNER, 26 Dec 2026 (handbook Part 332): "i think we agreed never to find (Chagua jina lako juu ili kuomba dakika au MB. / Pick your name above to ask for minutes or
   MB.) such in request since now everyone has their a/cs unless tell them to login with their id input if they didnt fill it." The card's line for "nobody yet" is the
   one that order quotes. */
test('NOBODY IS TOLD TO PICK THEIR NAME ON THE CARD: a person the server cannot recognise is told to fill in, or sign in with, their Staff ID, whatever name an old page sent; the old line is left to the sign-ins that still choose a name', async () => {
  const PICK = /Chagua jina lako|Pick your name/i;
  const linked = code => ({ access_codes: [{ code: MGR.code, name: MGR.name, role: 'MANAGER', teams: ['KONGOWE'], staff_id: code }] });
  // a personal code with no Staff ID: told to fill it in (the box is on the form above the card), and handed no form
  for (const args of [{}, { staffId: M1 }, { staffName: 'DEMO MANAGER ONE' }]) {
    const h = load(ADV_SRC, mkdb(), MGR, { view: 'advreq', args, device: '' });
    const c = cardOf(await openCard(h));
    assert.match(c, /<div class="sub" id="bnrNone"[^>]*>Jaza Staff ID yako juu ili kuomba dakika au MB\. \/ Fill in your Staff ID above to ask for minutes or MB\.<\/div>/, JSON.stringify(args));
    assert.ok(!PICK.test(c), 'never told to pick a name: ' + JSON.stringify(args)); assert.ok(!/bnrSend_/.test(c), 'no form'); assert.ok(!/DEMO MANAGER ONE/.test(c), 'and nobody\'s name');
  }
  // a team code that is not on a registered handset: told to sign in with its Staff ID (the instruction is on the form above)
  for (const device of ['', 'dev-nobody']) {
    const h = load(ADV_SRC, mkdb(), FO, { view: 'advreq', args: { staffId: F1 }, device });
    const c = cardOf(await openCard(h));
    assert.match(c, /Ingia kwa Staff ID yako \(maelekezo yapo juu\) ili kuomba dakika au MB\. \/ Sign in with your Staff ID \(the instructions are above\) to ask for minutes or MB\./, 'device ' + JSON.stringify(device));
    assert.ok(!PICK.test(c)); assert.ok(!/bnrSend_/.test(c)); assert.ok(!/DEMO OFFICER/.test(c));
  }
  // a Staff ID that proves nobody is said in the server's own words
  const gone = load(ADV_SRC, mkdb(linked('NOPE/000/2026')), MGR, { view: 'advreq', device: '' });
  const cg = cardOf(await openCard(gone));
  assert.match(cg, /Staff ID iliyo kwenye msimbo wako haitumiki/); assert.match(cg, /Ask HR to look at it/); assert.ok(!PICK.test(cg)); assert.ok(!/bnrSend_/.test(cg));
  const far = load(ADV_SRC, mkdb(linked(F1)), MGR, { view: 'advreq', device: '' });           // a field officer's record on a manager's code
  assert.match(cardOf(await openCard(far)), /Sign in again \(HOPE Calls, or here with your own code\)/);
  // ...and a code that carries its own Staff ID is handed the form at once, with nothing picked
  const own = load(ADV_SRC, mkdb(linked(M1)), MGR, { view: 'advreq', device: '' });
  const co = cardOf(await openCard(own));
  assert.match(co, /<span>Kwa \/ For<\/span><b>DEMO MANAGER ONE<\/b>/); assert.match(co, /bnrSend_/);
  assert.deepEqual(own.calls.find(c => c[0] === 'bundleMine')[1], { staffId: '', staffName: '', dev: '' }, 'no name was sent');

  // THE SIGN-INS THAT STILL CHOOSE A NAME: an admin is told to pick the staff member, never "your name"
  const ADMIN = { code: 'ZQ-AD-9001', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'advreq'], allTabs: true };
  const adm = load(ADV_SRC, mkdb(), ADMIN, { view: 'advreq', device: '' });
  const ca = cardOf(await openCard(adm));
  assert.match(ca, /Chagua mfanyakazi juu ili kumwombea dakika au MB\. \/ Pick the staff member above to ask for minutes or MB for them\./); assert.ok(!PICK.test(ca)); assert.ok(!/bnrSend_/.test(ca));
  const admPicked = load(ADV_SRC, mkdb(), ADMIN, { view: 'advreq', args: { staffId: F1 }, device: '' });
  assert.match(cardOf(await openCard(admPicked)), /<span>Kwa \/ For<\/span><b>DEMO OFFICER ONE<\/b>/);
  // a book that has not got the Staff ID column cannot prove anybody: it keeps the picker and the old line, and a picked name that fails a check reads the check
  const OLD = { missingColumns: { access_codes: ['staff_id'] } };
  const old = load(ADV_SRC, mkdb({}, OLD), MGR, { view: 'advreq', device: '' });
  assert.match(cardOf(await openCard(old)), /Chagua jina lako juu ili kuomba dakika au MB/); assert.ok(!/bnrSend_/.test(cardOf(old.win.HEAD)));
  const role = load(ADV_SRC, mkdb({}, OLD), MGR, { view: 'advreq', args: { staffId: F1 }, device: '' });
  assert.match(cardOf(await openCard(role)), /not of your role/);
});
test('SENDING: the confirmation names the person and what is asked, the ask carries the kind, the person\'s ID, the number of the press and the note, and NO AMOUNT; the card is asked again; one press sent twice is one request', async () => {
  const db = mkdb();
  const h = load(ADV_SRC, db, FO, { view: 'advreq' });
  let head = await openCard(h); h.mount('bnrHost');
  h.fire(cardOf(head), 'bnrNote', 'oninput', 'for the field');
  h.win.bnrSend_(); await settle();
  assert.match(h.confirms[0], /^Tuma ombi la dakika kwa DEMO OFFICER ONE\? \/ Send a request for minutes for DEMO OFFICER ONE\?$/);
  const sent = h.calls.find(c => c[0] === 'bundleRequest');
  assert.deepEqual(Object.keys(sent[1]).sort(), ['dev', 'kind', 'note', 'sid', 'staffId', 'staffName', 'usage']);
  assert.equal(sent[1].staffId, F1); assert.equal(sent[1].staffName, 'DEMO OFFICER ONE'); assert.equal(sent[1].dev, 'dev1'); assert.equal(sent[1].kind, 'minutes'); assert.equal(sent[1].note, 'for the field'); assert.equal(sent[1].usage, null, 'a browser sends no usage');
  assert.match(sent[1].sid, /^s[a-z0-9]{6,}$/);
  assert.deepEqual(h.toasts.pop(), ['✅ Ombi limetumwa. / The request is sent.', false]);
  assert.equal(db._dump('bundle_requests').length, 1); assert.equal(db._dump('bundle_requests')[0].amount, 0);
  assert.equal(h.calls.filter(c => c[0] === 'bundleMine').length, 2, 'the card is asked again for the list');
  const card = cardOf(h.win.HEAD);
  assert.match(card, /✅ Dakika \/ Minutes: limetumwa kwa wahasibu/); assert.match(card, /Una ombi ambalo halijahudumiwa: dakika \/ minutes/);
  assert.match(card, /Maombi yako ya karibuni/); assert.ok(!/value="for the field"/.test(card), 'the note is empty again after a request');
  assert.match(card, /<b>Dakika \/ Minutes<\/b><div class="fldnote">[^<]*<\/div><\/td><td style="white-space:normal;vertical-align:top">⬜ Haijahudumiwa \/ Not served<\/td>/);
  // the same press sent twice at once: one request, and the card says it was already sent
  const sid = sent[1].sid;
  const r2 = await portalApiTwice(db, FO, { dev: 'dev1', kind: 'mb', sid });
  assert.equal(db._dump('bundle_requests').filter(x => x.kind === 'mb').length, 1, 'one MB request, however many times the one press arrived'); assert.ok(r2.some(x => x.status === 'fulfilled'));
});
async function portalApiTwice(db, user, args) {
  const out = await Promise.allSettled([portalApi(db, user, 'bundleRequest', args, NOW), portalApi(db, user, 'bundleRequest', args, NOW)]);
  return out.map(o => ({ status: o.status, value: o.value, reason: o.reason }));
}

test('INSIDE THE INSTALLED APP THE PHONE\'S READING GOES WITH A REQUEST AND NOTHING OF IT IS SHOWN: read a moment after the screen is drawn and again at the send, the month and the last seven days; the server refuses what its list refuses and the person is told only that it was refused', async () => {
  const apps = [{ pkg: 'com.instagram.android', app: 'Instagram', mb: 3200.4 }, { pkg: 'com.whatsapp', app: 'WhatsApp', mb: 900 }, { pkg: 'com.x', app: 'Tiny', mb: 0.1 }];
  const db = mkdb();
  const h = load(ADV_SRC, db, FO, { view: 'advreq', bridge: { access: true, usage: { apps } } });
  let head = await openCard(h); h.mount('bnrHost'); h.mount('bnrUsage');
  assert.deepEqual(h.bridgeCalls, [], 'the phone is not asked while the screen is drawn');
  assert.match(cardOf(head), /<div id="bnrUsage"><\/div>/, 'nothing is said while the phone is read'); assert.deepEqual(h.timers.map(t => t.ms), [80]);
  await h.pause();
  assert.deepEqual(h.bridgeCalls.map(c => c[0]), ['hasUsageAccess', 'getAppUsage', 'getAppUsage']);
  assert.deepEqual(h.bridgeCalls[1].slice(1), [MONTH_START, NOW, 60], 'the first of this month (East Africa time) to now, the biggest sixty');
  assert.deepEqual(h.bridgeCalls[2].slice(1), [NOW - 7 * DAY, NOW, 60], 'and the last seven days');
  assert.match(h.win.HEAD, /<div id="bnrUsage"><\/div>/, 'and nothing of what was read is drawn'); assert.ok(!/Instagram|WhatsApp|Tiny|3,200|<table/.test(cardOf(h.win.HEAD)), 'no app, no figure, no table');
  h.fire(cardOf(h.win.HEAD), 'bnrKind', 'onchange', 'mb'); await h.pause();
  h.bridgeCalls.length = 0;
  h.win.bnrSend_(); await settle();
  const sent = h.calls.find(c => c[0] === 'bundleRequest')[1];
  assert.equal(sent.usage.since, MONTH_START); assert.equal(sent.usage.until, NOW); assert.equal(sent.usage.apps.length, 3); assert.equal(sent.kind, 'mb');
  assert.equal(sent.usage.week.since, NOW - 7 * DAY); assert.equal(sent.usage.week.apps.length, 3);
  assert.deepEqual(h.bridgeCalls.map(c => c[0]), ['getAppUsage', 'getAppUsage'], 'read again at the moment of sending, the month and the week, so that what goes is what the phone holds now');
  const w = db._dump('bundle_requests')[0];
  assert.equal(w.status, 'rejected'); assert.equal(w.auto, true); assert.equal(w.top_app, 'Instagram'); assert.equal(w.amount, 0); assert.equal(w.data_usage.week.total, 4100);
  const card = cardOf(h.win.HEAD);
  assert.match(card, /⛔ MB: Ombi la MB limekataliwa\. Wasiliana na wahasibu\. \/ The MB request was refused\. Please see the accountants\./, 'the person reads that it was refused, on the card, where a toast would be gone');
  assert.match(card, /<b>MB<\/b><div class="fldnote">[^<]*<\/div><\/td><td style="white-space:normal;vertical-align:top">⛔ Imekataliwa \/ Refused<div class="fldnote">/, 'refused, with the reason under it');
  assert.deepEqual(findWords(card, DATA_WORDS), [], 'and nothing of the phone, the apps or the list is told, before or after');
});

test('A REQUEST FOR MINUTES CARRIES THE READING TOO (the accountant weighs the week before granting), and a minutes request is never refused by the list of apps', async () => {
  const apps = [{ pkg: 'com.instagram.android', app: 'Instagram', mb: 3200 }];
  const db = mkdb();
  const h = load(ADV_SRC, db, FO, { view: 'advreq', bridge: { access: true, usage: { apps } } });
  await openCard(h); h.mount('bnrHost'); h.mount('bnrUsage'); await h.pause();
  h.win.bnrSend_(); await settle(); await h.pause();
  const sent = h.calls.find(c => c[0] === 'bundleRequest')[1];
  assert.equal(sent.kind, 'minutes'); assert.equal(sent.usage.apps.length, 1); assert.equal(sent.usage.week.apps.length, 1);
  assert.equal(h.run('BNR_.result').requests[0].status, 'open'); assert.ok(!('usage' in h.run('BNR_.result')), 'the answer says nothing of the phone');
  assert.equal(db._dump('bundle_requests')[0].data_usage.week.total, 3200);
});

test('THE NUMBER OF A PRESS: kept when the request failed (a retry of a lost answer is then the same request), and a new one for the next request after one that went through', async () => {
  let n = 0;
  const db = mkdb();
  const h = load(ADV_SRC, db, FO, { view: 'advreq', answer: fn => (fn === 'bundleRequest' && ++n === 1 ? new Error('network') : undefined) });
  await openCard(h); h.mount('bnrHost');
  h.win.bnrSend_(); await settle();
  assert.equal(h.toasts.pop()[1], true, 'the first try failed and said so'); assert.equal(db._dump('bundle_requests').length, 0);
  h.win.bnrSend_(); await settle();
  assert.equal(db._dump('bundle_requests').length, 1, 'the second try went through');
  // the next request is another press: an MB request this time (a minutes one would be told one is open already)
  h.fire(cardOf(h.win.HEAD), 'bnrKind', 'onchange', 'mb');
  h.win.bnrSend_(); await settle();
  const sids = h.calls.filter(c => c[0] === 'bundleRequest').map(c => c[1].sid);
  assert.equal(sids.length, 3);
  assert.equal(sids[0], sids[1], 'the retry carries the number of the press that failed');
  assert.notEqual(sids[2], sids[1], 'the next request after one that went through has a number of its own');
  assert.equal(db._dump('bundle_requests').length, 2);
});

test('THE CARD DRAWS NOTHING OF WHAT THE PHONE READ, and sends every app the phone gave (the server cleans them and keeps ten)', async () => {
  const apps = Array.from({ length: 9 }, (_, i) => ({ pkg: 'com.app' + i, app: 'App' + i, mb: 900 - i * 100 }));
  const h = load(ADV_SRC, mkdb(), FO, { view: 'advreq', bridge: { access: true, usage: { apps } } });
  const head = await openCard(h); h.mount('bnrHost'); h.mount('bnrUsage');
  h.fire(cardOf(head), 'bnrKind', 'onchange', 'mb'); await h.pause();
  assert.match(h.win.HEAD, /<div id="bnrUsage"><\/div>/);
  assert.ok(!/App\d|<table/.test(cardOf(h.win.HEAD)), 'no app is named and no table is drawn');
  h.win.bnrSend_(); await settle();
  assert.equal(h.calls.find(c => c[0] === 'bundleRequest')[1].usage.apps.length, 9, 'all nine go: the server keeps what it keeps');
});

const NOTHING = /<div id="bnrUsage"><\/div>/, ALLOW = /onclick="return bnrGrant_\(\)">Ruhusu auto updates \/ Allow auto updates<\/button>/;
const MODES = [
  ['nopermission', { bridge: { access: false, usage: {} } }, ALLOW],
  ['permission error from the phone', { bridge: { access: true, usage: { error: 'permission' } } }, ALLOW],
  ['error', { bridge: { access: true, usage: () => 'not json' } }, NOTHING],
  ['error shape', { bridge: { access: true, usage: { apps: 'no' } } }, NOTHING],
  ['nothing used', { bridge: { access: true, usage: { apps: [] } } }, NOTHING, true],
  ['a browser', {}, NOTHING],
  ['an older app', { oldBridge: true }, /Tafadhali sasisha programu\. \/ Please update the app\./],
];

test('THE PERSON IS ASKED ONLY TO ALLOW AUTO UPDATES, OR TO UPDATE THE APP, AND THE REQUEST GOES ALL THE SAME: no permission, a phone that answers badly, a browser, an older app', async () => {
  for (const [what, o, re, read] of MODES) {
    const db = mkdb();
    const h = load(ADV_SRC, db, FO, { view: 'advreq', ...o });
    const head = await openCard(h); h.mount('bnrHost'); h.mount('bnrUsage');
    h.fire(cardOf(head), 'bnrKind', 'onchange', 'mb'); await h.pause();
    assert.match(h.win.HEAD, re, what);
    assert.ok(!/undefined|NaN|\bnull\b/.test(cardOf(h.win.HEAD)), what + ': no stray word');
    assert.deepEqual(findWords(cardOf(h.win.HEAD), DATA_WORDS), [], what + ': nothing of the phone is told');
    h.win.bnrSend_(); await settle();
    const sent = h.calls.find(c => c[0] === 'bundleRequest')[1];
    if (read) assert.deepEqual(J(sent.usage.apps), [], what + ': a read with no app is a read, and goes');
    else assert.equal(sent.usage, null, what + ': goes without the reading');
    const filed = h.run('BNR_.result');
    assert.ok(filed && filed.requests[0].status === 'open', what + ': filed open, never refused for what was not read');
    assert.equal(db._dump('bundle_requests')[0].data_usage === null, !read, what + ': what the server kept');
  }
  // the person allows from the card: the phone's own settings screen is opened, and "I have allowed" looks again
  const h = load(ADV_SRC, mkdb(), FO, { view: 'advreq', bridge: { access: false, usage: { apps: [] } } });
  const head = await openCard(h); h.mount('bnrHost'); h.mount('bnrUsage');
  h.fire(cardOf(head), 'bnrKind', 'onchange', 'mb'); await h.pause();
  assert.match(h.win.HEAD, ALLOW); assert.match(h.win.HEAD, /onclick="return bnrRecheck_\(\)">Nimeruhusu \/ I have allowed<\/button>/);
  assert.ok(!/Allow restricted settings/.test(h.win.HEAD), 'before a try, nothing of Android\'s refusal');
  h.win.bnrGrant_(); assert.ok(h.bridgeCalls.some(c => c[0] === 'requestUsageAccess'));
  h.bridgeCalls.length = 0; h.win.bnrRecheck_(); await h.pause(); assert.deepEqual(h.bridgeCalls.map(c => c[0]), ['hasUsageAccess'], 'looked again');
  // the owner's phone, 24 Dec 2026 (handbook Part 320): Android refused the switch ("App was denied access") for the app it lists as HOPE LOAN
  assert.match(h.win.HEAD, /App was denied access[\s\S]*Apps &rarr; HOPE LOAN[\s\S]*Allow restricted settings/, 'after a try: the step Android asks for, naming the app as the phone lists it');
  assert.deepEqual(findWords(cardOf(h.win.HEAD), DATA_WORDS), [], 'and still nothing of the phone is told');
});

test('NOT ONE WORD OF THE PHONE\'S READING REACHES THE PERSON WHO ASKS: the module\'s own source, the card in every state, every answer of the server to them (a refusal of the system included), and the helper\'s words', async () => {
  assert.deepEqual(findWords(ADV_SRC, DATA_WORDS), [], 'the module is served to every staff member who opens Advance request');
  const seen = [];
  for (const [, o] of MODES) {
    const h = load(ADV_SRC, mkdb(), FO, { view: 'advreq', ...o });
    const head = await openCard(h); h.mount('bnrHost'); h.mount('bnrUsage');
    h.fire(cardOf(head), 'bnrKind', 'onchange', 'mb'); await h.pause();
    seen.push(cardOf(h.win.HEAD));
  }
  const apps = [{ pkg: 'com.instagram.android', app: 'Instagram', mb: 3200 }, { pkg: 'com.zhiliaoapp.musically', app: 'TikTok', mb: 100 }];
  const usage = { since: MONTH_START, until: NOW - 5 * MIN, apps };
  // a request the system refuses, one the accountants refused in their own words, and one served: what the person is answered
  const db = mkdb({ bundle_requests: [row({ id: 'old1', kind: 'mb', status: 'rejected', auto: true, reject_reason: 'Ombi la MB limekataliwa kiotomatiki ... Instagram (3,200 MB) ... apps that refuse an MB request', decided_by: 'MFUMO / SYSTEM', decided_at: iso(NOW - DAY), created_at: iso(NOW - DAY), top_app: 'Instagram', top_app_mb: 3200, data_usage: { since: MONTH_START, until: NOW - DAY, total: 3300, apps } }),
    row({ id: 'old2', status: 'rejected', reject_reason: 'wrong number', decided_by: 'DEMO ACCOUNTANT ONE', created_at: iso(NOW - 2 * DAY) })] });
  const asked = await portalApi(db, FO, 'bundleRequest', { dev: 'dev1', mb: '500', sid: 'dw', usage }, NOW);
  assert.equal(asked.requests[0].status, 'rejected', 'the list refuses it');
  const mine = await portalApi(db, FO, 'bundleMine', { dev: 'dev1' }, NOW);
  assert.equal(mine.mine.length, 3, 'the new one and the two old ones');
  assert.ok(mine.mine.some(x => x.why === 'wrong number'), 'a reason an accountant wrote stands');
  seen.push(JSON.stringify(asked), JSON.stringify(mine));
  const h = load(ADV_SRC, db, FO, { view: 'advreq', bridge: { access: true, usage: { apps } } });
  await openCard(h); seen.push(cardOf(h.win.HEAD));
  // the helper: what is for everybody and what is for the Advance request screen (the office's own screens keep theirs)
  const staffCards = CARDS.filter(c => !c.tabs || !c.tabs.length || c.tabs.includes('advreq'));
  const staffFaq = FAQ.filter(e => e.any || e.call || e.portal || (e.tabs || []).includes('advreq'));
  assert.ok(staffCards.some(c => c.id === 'admin-bundle-request') && staffFaq.some(e => e.id === 'bundle-usage-access') && staffFaq.some(e => e.id === 'bundle-refused'), 'the words about the card are among them');
  for (const c of staffCards) seen.push(c.id + ': ' + c.text);
  for (const e of staffFaq) seen.push(e.id + ': ' + [e.sw.q, e.sw.a, e.en.q, e.en.a].join(' | '));
  seen.push(GLOSSARY);
  for (const t of seen) assert.deepEqual(findWords(t, DATA_WORDS), [], String(t).slice(0, 120));
});

test('A REQUEST THE SERVER REFUSES IS SAID AND THE BUTTON IS GIVEN BACK; a request that is already open is told; a double press is one request', async () => {
  const db = mkdb({ bundle_requests: [row({ id: 'open1' })] });
  const h = load(ADV_SRC, db, FO, { view: 'advreq' });
  let head = await openCard(h); h.mount('bnrHost');
  h.win.bnrSend_(); await settle();
  assert.equal(h.toasts.length, 1); assert.equal(h.toasts[0][1], true); assert.match(h.toasts[0][0], /Tayari una ombi la dakika/);
  assert.ok(!/disabled/.test(cardOf(h.win.HEAD)), 'the button is given back'); assert.equal(db._dump('bundle_requests').length, 1);
  // a request the server answers with `again`
  const h2 = load(ADV_SRC, mkdb(), FO, { view: 'advreq', answer: fn => (fn === 'bundleRequest' ? { name: 'DEMO OFFICER ONE', requests: [{ id: 'x', kind: 'minutes', amount: 30, status: 'open', auto: false, why: null }], again: true, usage: 'none', usageNote: null } : undefined) });
  await openCard(h2); h2.mount('bnrHost');
  h2.win.bnrSend_(); await settle();
  assert.match(cardOf(h2.win.HEAD), /Ombi hili lilishatumwa\. \/ This request was already sent\./);
  // while a request is on its way the button says so and is off; a second press is not sent
  let release; const slow = new Promise(r => { release = r; });
  const h3 = load(ADV_SRC, mkdb(), FO, { view: 'advreq', answer: fn => (fn === 'bundleRequest' ? slow : undefined) });
  await openCard(h3); h3.mount('bnrHost');
  h3.win.bnrSend_(); await settle();
  assert.match(h3.win.HEAD, /<button class="btn w" type="button" onclick="return bnrSend_\(\)" disabled>Inatuma… \/ Sending…<\/button>/);
  h3.win.bnrSend_(); await settle(); assert.equal(h3.calls.filter(c => c[0] === 'bundleRequest').length, 1, 'a second press while one is on its way sends nothing');
  release({ name: 'x', requests: [], again: false }); await settle();
  assert.ok(!/disabled/.test(cardOf(h3.win.HEAD)));
});

test('NO WORD OF THE WRITE-OFF ANYWHERE A PERSON READS: the two pages, and everything they draw in every state', async () => {
  for (const src of [REPORT_SRC, ADV_SRC]) assert.deepEqual(findWords(src, STAFF_WORDS), []);
  const seen = [];
  const r = load(REPORT_SRC, mkdb({ bundle_requests: REQUESTS() }), ACC);
  await r.win.VIEWS.bundle(); seen.push(r.win.HEAD); for (const f of ['open', 'served', 'rejected', 'all']) { r.win.bnFilter_(f); seen.push(r.win.HEAD); for (const x of r.win.S.rows) { r.win.ONROW(x); seen.push(lastDrawer(r)); } }
  for (const [user, db] of [[FO, mkdb({ bundle_requests: REQUESTS() })], [MGR, mkdb()], [VIEWFO, mkdb()], [FO, mkdb({}, { missingTables: ['bundle_requests'] })]]) { const c = load(ADV_SRC, db, user, { view: 'advreq', bridge: { access: false, usage: {} } }); seen.push(await openCard(c)); if (/id="bnrKind"/.test(c.win.HEAD)) { c.mount('bnrHost'); c.fire(cardOf(c.win.HEAD), 'bnrKind', 'onchange', 'both'); await c.pause(); seen.push(c.win.HEAD); } }
  assert.ok(seen.length >= 19, 'the sweep visited the report in every state and the card for every kind of person (' + seen.length + ')');
  for (const t of seen) assert.deepEqual(findWords(t, STAFF_WORDS), [], String(t).slice(0, 80));
});
