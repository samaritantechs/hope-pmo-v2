/* THE WRITE-OFF TAB, THE PAGE (handbook Part 175) -- the module public/mod/writeoff.js is RUN here in an empty window against stand-ins for the core page's helpers, with the
   answers the server gives (test/writeoff.test.mjs holds that side). What is held:

     "I need a nav to list all defaulters who have their chronic date column more than last 18 months so that in the normal defaulter customer cards - people can choose/tick
      and add custom comments to - so as to collect report of writing off defaulters from there. Also one can add attachment."        -- the owner, 29 Nov 2026

   one read for the list; the seven cards that are the list's filters; the direct list as a report of its own and the analysis under it, worked out from the rows the list drew;
   the AUDIT'S BLOCK on the normal defaulter card (handbook Part 177: the checklist itself, in the staff's words, is public/mod/extra.js and test/extra-page.test.mjs), drawn for a
   customer who has a checklist and for nobody else, saying where the case stands from the server's flag and never from a rule of its own; the admin's confirmation (Part 176);
   and everything a person typed drawn as TEXT. The real page in a real browser is tools/browser-checks/portal-writeoff.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'public/mod/writeoff.js'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const require = createRequire(import.meta.url);
const W = await import('../api/_lib/writeoff.js');

const REASONS = W.REASONS.map(r => ({ n: r.n, sw: r.sw, en: r.en }));
const RULE = { direct: [1, 2], ticks: 3 };
const row = (ref, over = {}) => ({ ref, team: 'KONGOWE', full_name: 'CUSTOMER ' + ref, contact: '0712' + ref, guarantor_name: 'G', guarantor_contact: '0600', status: 'Chronic', ds: '3/12', dc: 4, days_elapsed: 400,
  arrears: 10000, balance: 50000, chronic_date: '2025-01-01', disb_date: '2024-01-01', expire_date: '2024-04-01', last_trans_date: '2024-02-01', zone: 'DZ', branch: 'B', months: 22,
  candidate: true, onFile: true, marked: false, reasons: [], ticks: 0, direct: false, comment: '', marked_by: null, marked_at: null, updated_by: null, updated_at: null, files: 0,
  confirmed: false, confirmed_at: null, confirmed_by: null, confirmed_arrears: null, confirmed_note: null, ...over });
const LIST = () => ({ on: true, note: null, today: '2026-11-29', cutoff: '2025-05-29', months: 18, date: '2026-11-29', reasons: REASONS, rule: RULE, limits: { files: 5, bytes: 614400, comment: 4000 }, canEdit: true,
  rows: [
    row('1001', { chronic_date: '2024-01-10', months: 34, arrears: 90000 }),                                                           // not looked at
    row('1002', { chronic_date: '2024-03-03', arrears: 20000, marked: true, reasons: [3, 4], ticks: 2, comment: 'Kesi inakuja', marked_by: 'ASHA' }),     // marked, not direct
    row('1003', { team: 'MBAGALA', arrears: 30000, marked: true, reasons: [1], ticks: 1, direct: true, comment: 'Amefariki', marked_by: 'JUMA G', files: 2 }),    // direct (death)
    row('1004', { arrears: 5000, marked: true, reasons: [3, 5, 7], ticks: 3, direct: true, comment: '<img src=x onerror=alert(1)>', marked_by: '<b>EVIL</b>' }),  // direct (three)
    row('1005', { arrears: 7000, marked: true, reasons: [2], ticks: 1, direct: true, confirmed: true, confirmed_at: '2026-11-28T10:00:00Z', confirmed_arrears: 7000 }),
    row('9999', { team: 'KONGOWE', full_name: 'LEFT THE FILE', candidate: false, onFile: false, marked: true, reasons: [2], ticks: 1, direct: true, arrears: 7000, chronic_date: '2023-01-01', months: 46 }),
    row('1006', { chronic_date: '2025-03-01', candidate: false, onFile: true, marked: true, reasons: [], ticks: 0, comment: 'Tarehe ya chronic imebadilishwa.', months: 20 }),       // a case with a comment only, whose chronic date is no longer old
  ] });

/** A small DOM: enough for the block's own wiring. The host's `innerHTML` is read for the buttons it holds. */
function makeDom(win) {
  const els = {};
  const mk = (id, props = {}) => (els[id] = { id, disabled: false, value: '', textContent: '', files: null, attrs: {}, getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; }, ...props });
  const host = {
    attrs: { 'data-ref': '1004' }, _html: '',
    getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; },
    get innerHTML() { return this._html; },
    set innerHTML(v) {
      this._html = String(v);
      for (const id of ['woHint', 'woConfirm', 'woConfNote', 'woUnconfirm']) { if (new RegExp('id="' + id + '"').test(this._html)) mk(id); else delete els[id]; }
    },
    querySelectorAll() { return []; },
  };
  els.woBox = host;
  win.document = {
    getElementById: id => els[id] || null,
    addEventListener: () => {},
    createElement: tag => ({ tag, style: {}, click() {}, setAttribute() {} }),
    body: { appendChild: () => {}, removeChild: () => {} },
  };
  return { els, host };
}

function load(srvAnswers = {}) {
  const calls = [], drawn = [], toasts = [], confirms = [], renders = [];
  const win = {
    S: { args: {}, filters: {}, view: 'writeoff', sort: null, asc: true }, VIEWS: {}, BOARDS: {}, HEAD: '', ONROW: null,
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => Math.round(Number(n) || 0).toLocaleString('en-US'),
    col: (key, label, kind) => ({ key, label, kind: kind || 'text' }),
    kpi: (l, v, s, cls) => '<div class="kpi"><K ' + l + '|' + v + '|' + (s || '') + '|' + (cls || '') + '></div>',
    bar: html => '<div class="bar">' + html + '</div>',
    sumRow: (rows, fields) => { const o = {}; fields.forEach(f => { o[f] = rows.reduce((s, r) => s + (Number(r[f]) || 0), 0); }); return o; },
    board: (id, title, sub, rows, cols, total) => { win.__boards = win.__boards || {}; win.__boards[id] = { id, title, sub, rows, cols: cols.map(c => c.key), total }; return '[board ' + id + ']'; },
    srv: (fn, args) => { calls.push([fn, args]); const a = srvAnswers[fn]; if (a instanceof Error) return Promise.reject(a); return Promise.resolve(typeof a === 'function' ? a(args) : a); },
    toast: (m, bad) => toasts.push([m, !!bad]),
    drawer: (html, opts) => drawn.push({ html, opts }),
    render: () => renders.push(1),
    confirm: m => { confirms.push(m); return win.__confirm !== false; },
    openFollowup: r => { win.__opened = r; },
    /* The checklist's module (public/mod/extra.js) is another file: its two functions this block meets are stood in for here, and tested in test/extra-page.test.mjs. */
    xfCard_: r => { win.__xf.push(r); return Promise.resolve(); }, xfUnsaved_: () => !!win.__unsaved, __xf: [],
    window: null, setTimeout: () => 0,
  };
  win.window = {};
  const dom = makeDom(win);
  vm.createContext(win);
  vm.runInContext(SRC, win);
  return { win, calls, drawn, toasts, confirms, renders, ...dom };
}
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const deq = (a, b, m) => assert.deepEqual(J(a), J(b), m);
const kpis = html => [...html.matchAll(/<K ([^|]*)\|([^|]*)\|([^|]*)\|([^>]*)>/g)].map(m => m.slice(1));
const CASE = (over = {}) => ({ on: true, note: null, ref: '1004', today: '2026-11-29', cutoff: '2025-05-29', months: 18, date: '2026-11-29', reasons: REASONS, rule: RULE, limits: { files: 5, bytes: 614400, comment: 4000 },
  canEdit: true, candidate: true, onFile: true, case: false, files: [], row: row('1004'), ...over });

test('THE MODULE IS PLAIN ES5 (the Android app\'s older web views read it), defines the one view and the audit\'s block, and holds NOTHING of the checklist (that is public/mod/extra.js, for everybody)', () => {
  require('acorn').parse(SRC, { ecmaVersion: 5 });
  const { win } = load();
  assert.equal(typeof win.VIEWS.writeoff, 'function');
  for (const fn of ['woCard_', 'woDraw_', 'woConfirm_', 'woUnconfirm_', 'woSectionHtml_', 'woHintText_']) assert.equal(typeof win[fn], 'function', fn);
  for (const fn of ['woSave_', 'woAdd_', 'woOpenFile_', 'woDropFile_', 'woDirect_', 'woShrink_', 'woPrepare_']) assert.equal(typeof win[fn], 'undefined', fn + ' moved to the checklist\'s module');
  assert.ok(!/srv\('(writeoffSave|writeoffFileAdd|writeoffFile|writeoffFileRemove)'/.test(SRC), 'the block reads and confirms; it never saves, adds or removes a paper');
});

test('OPENING THE TAB ASKS THE SERVER ONCE; the seven cards count the list, the rows are the over-18-months customers, oldest first, and the direct card adds up what is still owed', async () => {
  const { win, calls } = load({ writeoffList: LIST() });
  await win.VIEWS.writeoff();
  deq(calls, [['writeoffList', {}]]);
  const k = kpis(win.HEAD);
  deq(k.map(x => x[0]), ['Zaidi ya miezi 18 / Over 18 months', 'Hawajaangaliwa / Not looked at yet', 'Wamewekewa alama, bado / Marked, not yet on the direct list', 'Orodha ya moja kwa moja / Direct write-off list',
    'Zimethibitishwa / Confirmed write-offs', 'Wameondoka kwenye faili / Left the file', 'Wote / All']);
  deq(k.map(x => x[1]), ['5', '1', '2', '3', '1', '1', '7'], 'candidates 1001-1005, never looked at 1001, marked-not-direct 1002 and 1006, direct 1003 1004 1005, confirmed 1005, gone 9999, all seven');
  assert.match(k[0][2], /arrears TZS 152,000 .* before 2025-05-29/, 'the five candidates still owe 90,000 + 20,000 + 30,000 + 5,000 + 7,000');
  assert.match(k[3][2], /arrears TZS 42,000/, 'the direct list still owes 30,000 + 5,000 + 7,000 (the one who left the file owes nothing now)');
  assert.ok(/data-arg="show" data-val="direct"/.test(win.HEAD) && /data-val="cand"/.test(win.HEAD), 'a tap on a card is the bar\'s own filter');
  assert.deepEqual(J(win.S.rows.map(r => r.ref)), ['1001', '1002', '1003', '1004', '1005'], 'the default list is the customers over eighteen months, in the server\'s order');
  assert.equal(win.S.sort, 'chronic_date');
  assert.equal(win.S.asc, true);
  assert.equal(win.S.fit, 'words');
  assert.equal(win.ONROW, win.woOpen_);
  const kind = k => win.S.cols.find(c => c.key === k).kind;
  assert.deepEqual(['months', 'dc', 'ds'].map(kind), ['text', 'text', 'text'], 'months and installments are not summed on the list\'s total row');
  assert.deepEqual(['arrears', 'balance', 'ticks', 'files'].map(kind), ['money', 'money', 'num', 'num'], 'what is worth a total has one');
  deq(win.S.cols.map(c => c.key), ['ref', 'full_name', 'team', 'chronic_date', 'months', 'arrears', 'balance', 'ds', 'dc', 'rs', 'ticks', 'directTxt', 'files', 'comment', 'marked_by', 'stateTxt', 'confirmed_arrears', 'paidSince']);
  assert.match(win.HEAD, /<option>KONGOWE<\/option><option>MBAGALA<\/option>/, 'the team picks are the teams of the list');
  assert.match(win.S.foot, /1 Kifo \/ Death .* 7 Hajulikani alipo \/ Disappeared/, 'the footer names the seven reasons');
});

test('A CARD IS A FILTER, and the filters partition the customers: not looked at + marked-not-direct + direct = the customers still on the file over eighteen months or marked; the one who left is its own card', async () => {
  const { win } = load({ writeoffList: LIST() });
  const refs = async show => { win.S.args = { show }; win.S.sort = null; await win.VIEWS.writeoff(); return win.S.rows.map(r => r.ref); };
  deq(await refs('cand'), ['1001', '1002', '1003', '1004', '1005']);
  deq(await refs('none'), ['1001']);
  deq(await refs('watch'), ['1002', '1006']);
  deq(await refs('direct'), ['1003', '1004', '1005']);
  deq(await refs('gone'), ['9999']);
  deq(await refs('all'), ['1001', '1002', '1003', '1004', '1005', '9999', '1006']);
  deq(await refs('nonsense'), ['1001', '1002', '1003', '1004', '1005'], 'an unknown filter is the default one');
  const onFile = (await refs('all')).filter(r => r !== '9999');
  const parts = [...await refs('none'), ...await refs('watch'), ...await refs('direct')].sort();
  deq(parts, onFile.sort(), 'none + watch + direct are every customer still on the file, each once');
});

test('THE ROWS CARRY THE WORDS THE TABLE AND ITS EXPORTS PRINT, and the server\'s own rows are not written to', async () => {
  const list = LIST();
  const before = JSON.stringify(list);
  const { win } = load({ writeoffList: list });
  win.S.args = { show: 'all' };
  await win.VIEWS.writeoff();
  assert.equal(JSON.stringify(list), before, 'the answer the server sent is untouched');
  const r = Object.fromEntries(win.S.rows.map(x => [x.ref, x]));
  assert.equal(r['1004'].rs, '3, 5, 7');
  assert.equal(r['1004'].directTxt, 'NDIO / YES');
  assert.equal(r['1004'].reasonsText, 'Notisi ya madai / Demand notice; Ana kesi mahakamani / Court case; Hajulikani alipo / Disappeared');
  assert.equal(r['1002'].directTxt, '');
  assert.equal(r['1001'].stateTxt, 'Haijaangaliwa / Not looked at');
  assert.equal(r['1002'].stateTxt, 'Imewekewa alama / Marked');
  assert.equal(r['1003'].stateTxt, 'Moja kwa moja / Direct');
  assert.equal(r['1005'].stateTxt, 'Imethibitishwa / Confirmed');
  assert.equal(r['9999'].stateTxt, 'Ameondoka kwenye faili / Left the file');
  assert.equal(r['9999'].directTxt, '', 'a customer who has left the file is not on the direct list to write off, whatever their ticks say');
  assert.equal(r['1006'].stateTxt, 'Chini ya miezi 18 / Under 18 months');
});

test('THE REPORT AND THE ANALYSIS: the direct list is a board of its own (only customers still owing), by reason counts distinct customers, by team adds the teams', async () => {
  const { win } = load({ writeoffList: LIST() });
  await win.VIEWS.writeoff();
  assert.match(win.S.tail, /\[board woDirect\]\[board woConfirmed\]\[board woReason\]\[board woTeam\]/, 'the report, the confirmed write-offs, then the analysis by reason, then by team');
  const d = win.__boards.woDirect;
  deq(d.rows.map(r => r.ref), ['1003', '1004', '1005'], 'the direct list: death, three reasons and a confirmed disability; the one who left the file is not on it');
  assert.equal(d.title, 'Ripoti ya kufuta madeni moja kwa moja / Direct write-off list report');
  deq(d.cols, ['ref', 'full_name', 'team', 'contact', 'chronic_date', 'months', 'arrears', 'balance', 'reasonsText', 'comment', 'files', 'marked_by', 'marked_at', 'stateTxt', 'confirmed_arrears', 'confirmed_by', 'confirmedDay']);
  deq(d.total, { arrears: 42000, balance: 150000, files: 2 });
  const r = win.__boards.woReason;
  deq(r.rows.map(x => [x.customers, x.direct]), [[1, 1], [1, 1], [2, 1], [1, 0], [1, 1], [0, 0], [1, 1]], 'customers and direct customers for each reason: 1 death (1003), 2 disability (1005), 3 notice (1002 1004), 4 broker (1002), 5 court (1004), 6 bankruptcy (nobody), 7 disappeared (1004)');
  assert.match(r.rows[0].reason, /^1 · Kifo \/ Death$/);
  assert.equal(r.total.customers, 4, 'four DISTINCT customers carry a reason (1002 1003 1004 1005): the rows add up to more because 1004 carries three and 1002 two');
  assert.equal(r.total.direct, 3);
  assert.equal(r.total.arrears, 20000 + 30000 + 5000 + 7000, 'their arrears, each customer once');
  const t = win.__boards.woTeam;
  deq(t.rows.map(x => [x.team, x.candidates, x.arrears, x.marked, x.direct, x.directArrears]), [['KONGOWE', 4, 122000, 4, 2, 12000], ['MBAGALA', 1, 30000, 1, 1, 30000]],
    'KONGOWE: 4 over eighteen months (1001 1002 1004 1005), 122,000 owed; 4 marked (1002 1004 1005 1006: the one who left the file is not counted); MBAGALA: 1003');
  deq(t.total, { candidates: 5, arrears: 152000, marked: 5, direct: 3, directArrears: 42000 });
  const empty = load({ writeoffList: { ...LIST(), rows: [] } });
  await empty.win.VIEWS.writeoff();
  assert.match(empty.win.S.tail, /Hakuna mteja kwenye orodha ya kufuta moja kwa moja bado/, 'no one on the direct list says so');
  assert.ok(!/woTeam/.test(empty.win.S.tail), 'no teams, no team board');
});

test('WITHOUT THE MIGRATION the tab says which file to run and a view-only code is told so; everything a person typed is drawn as text', async () => {
  const off = LIST(); off.on = false; off.note = W.NOTE; off.canEdit = false;
  const { win } = load({ writeoffList: off });
  await win.VIEWS.writeoff();
  assert.match(win.HEAD, /RUN-ME-094/);
  assert.match(win.HEAD, /Kuangalia tu \/ View only/);
  const evil = load({ writeoffList: LIST() });
  evil.win.S.args = { show: 'direct' };
  await evil.win.VIEWS.writeoff();
  const cell = evil.win.S.rows.find(r => r.ref === '1004');
  assert.equal(cell.comment, '<img src=x onerror=alert(1)>', 'the row keeps the text as typed; the table draws every cell through esc()');
  assert.ok(!/<img/.test(evil.win.HEAD + evil.win.S.tail.replace(/\[board [^\]]*\]/g, '')), 'nothing typed reaches the markup the module writes itself');
});

test('A ROW OPENS THE NORMAL DEFAULTER CARD (openFollowup, in the core page)', async () => {
  const { win } = load({ writeoffList: LIST() });
  await win.VIEWS.writeoff();
  win.ONROW(win.S.rows[0]);
  assert.equal(win.__opened.ref, '1001');
});

/* ---------------------------------------------------------------------- the audit's block on the card */
/* The checklist itself (seven boxes, a comment, papers) is public/mod/extra.js, drawn for EVERYBODY in the staff's words and tested in test/extra-page.test.mjs. What this module draws on the
   card, for a person who holds the tab, is the audit's block: where the customer stands against the direct list, what the admin confirmed and what that leaves out of the totals. */
test('THE BLOCK OF A CASE ON THE DIRECT LIST: the ticks in words, where the case stands against the list and who marked it; NO box, NO comment field and NO paper: those are the checklist\'s (public/mod/extra.js)', () => {
  const { win } = load();
  const html = win.woSectionHtml_(CASE({ case: true, row: row('1004', { marked: true, reasons: [1, 3], ticks: 2, direct: true, comment: 'Amefariki.', marked_by: 'JUMA G', marked_at: '2026-11-28T08:00:00Z' }) }));
  assert.match(html, /Kufuta deni \/ Write-off/);
  assert.match(html, /ORODHA YA MOJA KWA MOJA \/ DIRECT LIST/);
  assert.match(html, /Sababu zilizowekwa \/ Reasons ticked: 1 Kifo \/ Death; 3 Notisi ya madai \/ Demand notice/);
  assert.match(html, /Yuko kwenye orodha ya kufuta moja kwa moja\. \/ On the direct write-off list\./);
  assert.match(html, /Chronic 2025-01-01 · miezi \/ months 22 · deni \/ arrears TZS 10,000/);
  assert.ok(!/class="wocb"|class="xfcb"|id="woComment"|id="woSave"|id="woFile"|data-wo-open|data-wo-drop|<textarea|type="file"/.test(html), 'the checklist is drawn by another module, for everybody');
  assert.ok(!/Ufuatiliaji wa ziada|Extra followup/.test(html), 'and under the staff\'s own name there, not here');
});

test('THE BLOCK SAYS WHERE A CASE STANDS FROM THE SERVER\'S FLAG, never from a rule of its own: over all 128 sets of ticks the hint is "on the direct list" exactly when api/_lib/writeoff.js says so, and a rule the server changes is the rule it prints', () => {
  const { win } = load();
  for (let mask = 0; mask < 128; mask++) {
    const set = [1, 2, 3, 4, 5, 6, 7].filter((n, i) => mask & (1 << i));
    const direct = W.onDirectList(set);
    const hint = win.woHintText_({ rule: RULE, row: { reasons: set, direct } });
    assert.equal(/On the direct write-off list/.test(hint), direct, JSON.stringify(set));
    if (!direct) assert.match(hint, new RegExp('ticked ' + set.length + '\\)'), 'it counts the ticks that stand');
  }
  assert.match(win.woHintText_({ rule: { direct: [4], ticks: 9 }, row: { reasons: [5], direct: false } }), /Bado: sababu 4, au sababu 9 \(zilizowekwa 1\)\. \/ Not yet: reason 4, or 9 reasons \(ticked 1\)\./);
  assert.match(win.woHintText_({ row: { reasons: [], direct: false } }), /reason 1 or 2, or 3 reasons/, 'an answer with no rule in it reads the owner\'s own');
  assert.ok(!/woDirect_|RULE\.direct|\.direct\.indexOf|onDirectList/.test(SRC), 'the module holds no copy of the rule: the server answers it');
});

test('THE BLOCK TELLS WHY, for a customer who left the file, one who is no longer over eighteen months, a confirmed write-off and a book without the migration', () => {
  const { win } = load();
  assert.match(win.woSectionHtml_(CASE({ case: true, onFile: false, candidate: false, row: row('1004', { marked: true, onFile: false }) })), /AMEONDOKA KWENYE FAILI \/ LEFT THE FILE/);
  assert.match(win.woSectionHtml_(CASE({ case: true, candidate: false })), /CHINI YA MIEZI 18 SASA \/ UNDER 18 MONTHS NOW/);
  const conf = win.woSectionHtml_(CASE({ case: true, row: row('1004', { marked: true, reasons: [1], ticks: 1, direct: true, confirmed: true }) }));
  assert.match(conf, /IMETHIBITISHWA \/ CONFIRMED/);
  const off = win.woSectionHtml_(CASE({ on: false, note: W.NOTE }));
  assert.match(off, /RUN-ME-094/);
  assert.ok(!/Sababu zilizowekwa/.test(off), 'nothing to say about ticks where nothing can be saved');
  const none = win.woSectionHtml_(CASE({ case: true, row: row('1004', { marked: true, reasons: [], ticks: 0, comment: 'Maoni tu.' }) }));
  assert.match(none, /Reasons ticked: —/, 'a case with a comment and no ticks says none');
});

test('EVERYTHING A PERSON TYPED IS DRAWN AS TEXT: who marked it, who confirmed it, the confirmation\'s note', () => {
  const { win } = load();
  const html = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: row('1004', { marked: true, reasons: [1], ticks: 1, direct: true, confirmed: true, confirmed_by: '<b>EVIL</b>', confirmed_at: '2026-11-28', confirmed_note: '</div><script>alert(1)</script>', confirmed_arrears: 10 }) }));
  assert.ok(!/<script/.test(html) && !/<b>EVIL/.test(html), 'no tag the person typed is a tag');
  assert.ok(html.includes('&lt;/div&gt;&lt;script&gt;') && html.includes('&lt;b&gt;EVIL&lt;/b&gt;'), 'it is on the screen as the characters they typed');
});

test('THE BLOCK IS DRAWN FOR A CUSTOMER WHO HAS A CHECKLIST AND FOR NOBODY ELSE: a customer with none leaves the card exactly as it was; a book without the migration says so only on an old customer\'s card', () => {
  const { win, host } = load();
  host.innerHTML = 'old';
  win.woDraw_(host, CASE({ candidate: false, onFile: true, case: false }));
  assert.equal(host.innerHTML, '', 'nothing: an ordinary customer\'s card has no block');
  win.woDraw_(host, CASE());
  assert.equal(host.innerHTML, '', 'an old customer nobody has started a checklist for has none either (the checklist above is for starting it)');
  win.woDraw_(host, CASE({ case: true, row: row('1004', { marked: true, reasons: [3], ticks: 1 }) }));
  assert.match(host.innerHTML, /id="woSec"/, 'a customer who has a checklist has the block');
  win.woDraw_(host, CASE({ candidate: false, on: false, note: W.NOTE }));
  assert.equal(host.innerHTML, '', 'a book without the migration says nothing on an ordinary customer\'s card');
  win.woDraw_(host, CASE({ candidate: true, on: false, note: W.NOTE }));
  assert.match(host.innerHTML, /RUN-ME-094/, 'but says which file to run on an old customer\'s');
  win.woDraw_(host, null);
  assert.equal(host.innerHTML, '');
});

test('THE CARD ASKS FOR ITS CUSTOMER ONCE AND ONLY DRAWS WHERE IT WAS ASKED: a card closed or replaced while the server answers draws nothing; a failure says so in one grey line', async () => {
  const a = load({ writeoffCase: CASE({ case: true, row: row('1004', { marked: true, reasons: [1], ticks: 1, direct: true }) }) });
  await a.win.woCard_({ ref: '1004' });
  deq(a.calls, [['writeoffCase', { ref: '1004' }]]);
  assert.match(a.host.innerHTML, /id="woSec"/);
  const b = load({ writeoffCase: () => { b.host.setAttribute('data-ref', 'OTHER'); return CASE({ case: true }); } });
  b.host.innerHTML = 'untouched';
  await b.win.woCard_({ ref: '1004' });
  assert.equal(b.host.innerHTML, 'untouched', 'another card opened meanwhile: this answer is not drawn on it');
  const c = load({ writeoffCase: new Error('boom') });
  await c.win.woCard_({ ref: '1004' });
  assert.match(c.host.innerHTML, /did not load/);
  const none = load();
  none.els.woBox = undefined;
  await none.win.woCard_({ ref: '1004' });
  assert.equal(none.calls.length, 0, 'no box, no read');
});

test('WHEN THE CHECKLIST CHANGES (saved, a paper added or taken off) IT TELLS THIS BLOCK, which asks the server again and draws itself from the answer; the list behind follows only when the tab is open', async () => {
  const tick = () => new Promise(r => setImmediate(r));
  const ans = CASE({ case: true, row: row('1004', { marked: true, reasons: [1], ticks: 1, direct: true }) });
  const a = load({ writeoffCase: ans });
  assert.equal(typeof a.win.window.xfAfterSave_, 'function', 'the hook the checklist calls');
  a.win.window.xfAfterSave_('1004');
  await tick();
  deq(a.calls, [['writeoffCase', { ref: '1004' }]]);
  assert.match(a.host.innerHTML, /id="woSec"/);
  assert.equal(a.renders.length, 1, 'the tab is open behind the card: its list follows');
  const b = load({ writeoffCase: ans });
  b.win.S.view = 'followup';
  b.win.window.xfAfterSave_('1004');
  await tick();
  assert.equal(b.calls.length, 1);
  assert.equal(b.renders.length, 0, 'any other screen is left alone');
  const c = load({ writeoffCase: ans });
  c.els.woBox = undefined;
  c.win.window.xfAfterSave_('1004');
  await tick();
  assert.equal(c.calls.length, 0, 'no block on the card, no read');
});

/* ---------------------------------------------------------------------- the core page's side of it */
test('THE CORE PAGE: the tab is in the nav, mapped to its module, its reads are reads; the normal defaulter card has the checklist\'s box for everybody and the audit\'s box for a holder of the tab only', () => {
  assert.match(APP, /\{ id:'writeoff',\s+label:'Kufuta madeni \/ Write-off'/);
  assert.match(APP, /writeoff:'writeoff', adjust:'adjust'/);
  assert.match(APP, /writeoffList:1, writeoffCase:1, writeoffFile:1,/, 'reads, so a save elsewhere does not throw away what a screen shows');
  assert.ok(!/writeoffSave:1|writeoffFileAdd:1|writeoffFileRemove:1|writeoffConfirm:1|writeoffUnconfirm:1/.test(APP), 'the writes are not in the read list');
  const fu = APP.slice(APP.indexOf('function openFollowup(r){'), APP.indexOf('function openComplaint(r){'));
  assert.ok(fu.includes('<div id="xfBox"></div>') && fu.includes('<div id="woBox"></div>'), 'both boxes are in the normal defaulter card');
  assert.ok(fu.indexOf('id="xfBox"') < fu.indexOf('id="woBox"') && fu.indexOf('id="woBox"') < fu.indexOf('id="hist"'), 'the checklist, then the audit\'s block, above the history');
  assert.ok(/if \(!r\.appr && allowed\('writeoff'\)\) modLoad_\('writeoff'\)\.then\(function\(\)\{ woCard_\(r\); \}, function\(\)\{\}\);/.test(fu), 'the audit\'s block is asked for, and its module fetched, by a holder of the tab only, after the card is drawn; a failed module is silent');
  assert.ok(/modLoad_\('extra'\)\.then\(function\(\)\{ xfCard_\(r\); \}, function\(\)\{\}\);/.test(fu), 'the checklist is asked for by everybody who opens the card');
  assert.ok(/if \(!r\.appr\) modLoad_\('extra'\)/.test(fu), 'but not by an approved application\'s card, which is no defaulter card (handbook Part 287)');
  assert.ok(fu.indexOf("allowed('writeoff')") > fu.indexOf("srv('comments'"), 'after the card\'s own reads were started');
  assert.ok(fu.indexOf("modLoad_('extra')") < fu.indexOf("allowed('writeoff')"), 'the checklist first: the block follows it');
  const bld = /var BUILD = '([^']+)'/.exec(APP)[1];
  assert.ok(bld >= '2026-11-30-c', 'BUILD moved with the modules: ' + bld);
});


/* ======================================================================================================================================================================
   PART 2 (handbook Part 176): THE ADMIN'S CONFIRMATION ON THE PAGE -- the Confirmed card and what it says is being left out, the board of the confirmed by team, the card's section
   with the admin's two buttons, and the words on the dashboard's cards. */
const DIRECT = (over = {}) => row('1004', { marked: true, reasons: [1], ticks: 1, direct: true, arrears: 1000000, ...over });
const CONFIRMED = (over = {}) => DIRECT({ confirmed: true, confirmed_at: '2026-11-27T08:00:00.000Z', confirmed_by: 'THE ADMIN', confirmed_arrears: 1000000, confirmed_note: 'Bodi <b>imeidhinisha</b>', paidSince: 0, leftFile: false, ...over });
const LEFT_OUT = { on: true, date: '2026-11-27', arrears: 1400000, customers: 2, teams: [{ team: 'KONGOWE', arrears: 1000000, customers: 1 }, { team: 'MBAGALA', arrears: 400000, customers: 1 }] };
const CLICK = (els, id) => els[id].onclick();

test('THE ADMIN SEES THE CONFIRM BUTTON ON A DIRECT-LIST CUSTOMER WHO OWES AND IS OVER THE LINE; nobody else does, and the card says who confirms', () => {
  const { win } = load();
  const admin = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: DIRECT() }));
  assert.match(admin, /id="woConfirm"/); assert.match(admin, /id="woConfNote"/);
  assert.match(admin, /Thibitisha kufuta deni \/ Confirm write-off/);
  assert.match(admin, /TZS 1,000,000 litaondolewa kwenye jumla ya timu; [\s\S]*leaves the team's total/);
  const holder = win.woSectionHtml_(CASE({ canConfirm: false, case: true, row: DIRECT() }));
  assert.ok(!/id="woConfirm"/.test(holder) && !/id="woUnconfirm"/.test(holder), 'a holder of the tab alone has no button');
  assert.match(holder, /Msimamizi \(admin\) ndiye anayethibitisha .* The admin confirms/, 'and is told who does');
  const notDirect = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: row('1004', { marked: true, reasons: [3], ticks: 1, direct: false }) }));
  assert.ok(!/id="woConfirm"/.test(notDirect) && !/The admin confirms/.test(notDirect), 'a case that is not on the direct list is not offered');
  const gone = win.woSectionHtml_(CASE({ canConfirm: true, case: true, onFile: false, row: DIRECT({ onFile: false }) }));
  assert.ok(!/id="woConfirm"/.test(gone), 'a customer who left the file has nothing to leave out');
  const none = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: DIRECT({ arrears: 0 }) }));
  assert.ok(!/id="woConfirm"/.test(none), 'a customer who owes nothing has nothing to leave out');
  const under = win.woSectionHtml_(CASE({ canConfirm: true, case: true, candidate: false, row: DIRECT({ candidate: false }) }));
  assert.ok(!/id="woConfirm"/.test(under), 'a customer who is no longer over the line is not offered');
});

test('A CONFIRMED CARD SAYS WHO, WHEN AND WHAT IS LEFT OUT, shows what has been paid since, and gives the admin the way back; the note is text (the checklist above it is locked by the server: test/extra-page.test.mjs)', () => {
  const { win } = load();
  const html = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: CONFIRMED({ paidSince: 400000 }) }));
  assert.match(html, /IMETHIBITISHWA \/ CONFIRMED/); assert.match(html, /na \/ by THE ADMIN · 2026-11-27/);
  assert.match(html, /Owed when confirmed: TZS 1,000,000/); assert.match(html, /Paid since: TZS 400,000/);
  assert.match(html, /left out of the team's total/);
  assert.ok(html.includes('Bodi &lt;b&gt;imeidhinisha&lt;/b&gt;') && !html.includes('<b>imeidhinisha</b>'), 'the note is drawn as text');
  assert.match(html, /id="woUnconfirm"/); assert.ok(!/id="woConfirm"/.test(html) && !/id="woSave"/.test(html));
  const holder = win.woSectionHtml_(CASE({ canConfirm: false, case: true, row: CONFIRMED() }));
  assert.match(holder, /Imethibitishwa/); assert.ok(!/id="woUnconfirm"/.test(holder), 'a holder of the tab sees it, and cannot take it back');
  const left = win.woSectionHtml_(CASE({ canConfirm: true, case: true, onFile: false, row: CONFIRMED({ onFile: false, leftFile: true, paidSince: null }) }));
  assert.match(left, /No longer on the current file/); assert.ok(!/Paid since/.test(left), 'no payment is made up for a customer who left the file');
  const zero = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: CONFIRMED({ paidSince: 0 }) }));
  assert.ok(!/Paid since/.test(zero), 'nothing paid, nothing said');
});

test('THE CONFIRM BUTTON ASKS FIRST, SENDS THE REF AND THE NOTE, DRAWS THE CARD AGAIN FROM THE ANSWER AND LETS THE LIST FOLLOW; a refusal is said and the button comes back', async () => {
  const out = CASE({ canConfirm: true, case: true, row: CONFIRMED() });
  const { win, calls, toasts, confirms, renders, els, host } = load({ writeoffConfirm: out });
  win.woDraw_(host, CASE({ canConfirm: true, case: true, row: DIRECT() }));
  els.woConfNote.value = 'Bodi imeidhinisha 27/11';
  win.__confirm = false;
  await CLICK(els, 'woConfirm');
  assert.equal(calls.length, 0, 'a no to the question sends nothing'); assert.match(confirms[0], /Thibitisha kufuta deni la TZS 1,000,000\? .* Confirm this write-off\? TZS 1,000,000 will be left out/);
  win.__confirm = true;
  await CLICK(els, 'woConfirm');
  deq(calls, [['writeoffConfirm', { ref: '1004', note: 'Bodi imeidhinisha 27/11' }]]);
  assert.match(toasts[0][0], /Imethibitishwa/);
  assert.match(host.innerHTML, /id="woUnconfirm"/, 'the card is drawn again from the answer');
  assert.equal(renders.length, 1, 'and the list behind it follows');
  deq(win.__xf, [{ ref: '1004' }], 'and the checklist above, which the confirmation locks, is asked for again: it draws what the server says, in the staff\'s words');
  // a refusal: said, and the button is back
  const bad = load({ writeoffConfirm: Object.assign(new Error('Mteja huyu hana kesi'), { status: 400 }) });
  bad.win.woDraw_(bad.host, CASE({ canConfirm: true, case: true, row: DIRECT() }));
  await CLICK(bad.els, 'woConfirm');
  assert.deepEqual(bad.toasts[bad.toasts.length - 1], ['Mteja huyu hana kesi', true]);
  assert.equal(bad.els.woConfirm.disabled, false, 'the button is back, so it can be tried again');
});

test('TAKING A CONFIRMATION BACK ASKS FIRST, SENDS THE REF, AND DRAWS THE UNLOCKED CARD', async () => {
  const back = CASE({ canConfirm: true, case: true, row: DIRECT() });
  const { win, calls, toasts, confirms, renders, els, host } = load({ writeoffUnconfirm: back });
  win.woDraw_(host, CASE({ canConfirm: true, case: true, row: CONFIRMED() }));
  win.__confirm = false;
  await CLICK(els, 'woUnconfirm');
  assert.equal(calls.length, 0); assert.match(confirms[0], /Batilisha uthibitisho\? .* Take the confirmation back\?/);
  win.__confirm = true;
  await CLICK(els, 'woUnconfirm');
  deq(calls, [['writeoffUnconfirm', { ref: '1004' }]]);
  assert.match(toasts[0][0], /umebatilishwa|taken back/);
  assert.match(host.innerHTML, /id="woConfirm"/);
  deq(win.__xf, [{ ref: '1004' }], 'the checklist above is asked for again: it can be ticked again');
  assert.equal(renders.length, 1);
});

test('THE TAB: a Confirmed card with what is being left out, a note naming the teams, a board of the confirmed by team, and the columns for what was owed and what has been paid since', async () => {
  const list = LIST();
  list.rows = [DIRECT({ ref: '2001', arrears: 600000 }), ...list.rows.slice(0, 2),
    row('3001', { team: 'KONGOWE', arrears: 600000, marked: true, reasons: [1], ticks: 1, direct: true, confirmed: true, confirmed_at: '2026-11-27T08:00:00Z', confirmed_arrears: 1000000, paidSince: 400000, confirmed_by: 'THE ADMIN' }),
    row('3002', { team: 'MBAGALA', arrears: 400000, marked: true, reasons: [2], ticks: 1, direct: true, confirmed: true, confirmed_at: '2026-11-27T08:00:00Z', confirmed_arrears: 400000, paidSince: 0, confirmed_by: 'THE ADMIN' }),
    row('3003', { team: 'MBAGALA', arrears: 250000, candidate: false, onFile: false, marked: true, reasons: [1], ticks: 1, direct: true, confirmed: true, confirmed_at: '2026-11-20T08:00:00Z', confirmed_arrears: 250000, paidSince: null, leftFile: true })];
  list.leftOut = LEFT_OUT;
  const { win } = load({ writeoffList: list });
  await win.VIEWS.writeoff();
  const k = kpis(win.HEAD);
  const conf = k.find(x => x[0] === 'Zimethibitishwa / Confirmed write-offs');
  assert.equal(conf[1], '3'); assert.match(conf[2], /TZS 1,400,000 \(wateja 2\) yameondolewa kwenye jumla za timu \(faili la 2026-11-27\) \/ left out of the teams' totals \(deck of 2026-11-27\)/);
  assert.ok(/data-val="conf"/.test(win.HEAD), 'a tap on the card is the list\'s filter');
  assert.match(win.HEAD, /Imeondolewa kwenye jumla za timu \/ Left out of the teams' totals \(faili la \/ deck of <b>2026-11-27<\/b>\): <b>TZS 1,400,000<\/b>, wateja \/ customers <b>2<\/b>/);
  assert.match(win.HEAD, /KONGOWE TZS 1,000,000 \(1\) · MBAGALA TZS 400,000 \(1\)/);
  assert.match(win.HEAD, /urejeshaji hauathiriki[\s\S]*recovery is not touched/, 'and says the recovery is not touched');
  const b = win.__boards.woConfirmed;
  deq(b.rows, [{ team: 'KONGOWE', customers: 1, left: 0, owedThen: 1000000, owedNow: 600000, paid: 400000 }, { team: 'MBAGALA', customers: 2, left: 1, owedThen: 650000, owedNow: 400000, paid: 0 }]);
  deq(b.total, { customers: 3, left: 1, owedThen: 1650000, owedNow: 1000000, paid: 400000 });
  assert.match(win.S.tail, /\[board woDirect\]\[board woConfirmed\]\[board woReason\]\[board woTeam\]/);
  const cols = win.S.cols.map(c => c.key);
  for (const key of ['stateTxt', 'confirmed_arrears', 'paidSince']) assert.ok(cols.includes(key), key);
  assert.equal(win.S.cols.find(c => c.key === 'confirmed_arrears').kind, 'money');
  assert.ok(!cols.includes('confirmed_by') && !cols.includes('confirmedDay'), 'who and when are on the card and in the direct list report, not in this already wide list');
  win.S.args.show = 'conf';
  await win.VIEWS.writeoff();
  deq(win.S.rows.map(r => r.ref), ['3001', '3002', '3003'].sort((x, y) => 0) && win.S.rows.map(r => r.ref), 'the filter keeps the confirmed');
  assert.ok(win.S.rows.every(r => r.confirmed) && win.S.rows.length === 3);
  assert.equal(win.S.rows.find(r => r.ref === '3001').confirmedDay, '2026-11-27');
});

test('WITHOUT RUN-ME-095 THE TAB SAYS SO IN RED, naming the file, and with nothing confirmed it says nothing at all', async () => {
  const off = LIST(); off.leftOut = { on: false, file: 'db/RUN-ME-095', note: 'Uthibitisho umehifadhiwa, lakini ... db/RUN-ME-095-write-off-left-out-of-totals.sql ...' };
  off.rows[4] = { ...off.rows[4], confirmed: true };
  const a = load({ writeoffList: off });
  await a.win.VIEWS.writeoff();
  assert.match(a.win.HEAD, /<div class="note">⚠ Uthibitisho umehifadhiwa[\s\S]*db\/RUN-ME-095-write-off-left-out-of-totals\.sql/);
  const tile = kpis(a.win.HEAD).find(x => x[0] === 'Zimethibitishwa / Confirmed write-offs');
  assert.match(tile[2], /⚠ bado haijaondolewa .* nothing left out of the totals yet: run db\/RUN-ME-095/); assert.equal(tile[3], 'warnc');
  const quiet = LIST(); quiet.leftOut = null;
  quiet.rows = quiet.rows.map(r => ({ ...r, confirmed: false, confirmed_at: null }));
  const b = load({ writeoffList: quiet });
  await b.win.VIEWS.writeoff();
  assert.ok(!/Imeondolewa kwenye jumla za timu/.test(b.win.HEAD) && !/RUN-ME-095/.test(b.win.HEAD));
  assert.match(kpis(b.win.HEAD).find(x => x[0] === 'Zimethibitishwa / Confirmed write-offs')[2], /bado hakuna \/ none yet/);
  assert.ok(!b.win.S.tail.includes('woConfirmed'), 'no board when nothing is confirmed');
});

test('THE DASHBOARD SAYS WHAT WAS LEFT OUT in the small print of its Current arrears and Defaulters cards (woLeftNote_ in the core page), and nothing when nothing was', () => {
  const m = /function woLeftNote_\(c, count\)\{[\s\S]*?\n\}/.exec(APP);
  assert.ok(m, 'the helper is in the core page');
  const money = n => Math.round(Number(n) || 0).toLocaleString('en-US');
  const f = new Function('money', m[0] + '; return woLeftNote_;')(money);
  assert.equal(f({}), ''); assert.equal(f(null), ''); assert.equal(f({ writtenOff: null }), ''); assert.equal(f({ writtenOff: { arrears: 0, customers: 0 } }), '');
  assert.equal(f({ writtenOff: { arrears: 2000000, customers: 3 } }), ' · bila TZS 2,000,000 (wateja 3 waliofutwa) / excl. TZS 2,000,000 written off (3)', 'the arrears card says how much');
  assert.equal(f({ writtenOff: { arrears: 2000000, customers: 3 } }, true), ' · bila wateja 3 waliofutwa / excl. 3 written-off customers', 'the Defaulters card says how many customers');
  assert.equal(f({ writtenOff: { arrears: 1000000, customers: 1 } }, true), ' · bila wateja 1 waliofutwa / excl. 1 written-off customer', 'and one is not plural');
  assert.equal(f({ writtenOff: { arrears: 0, customers: 2 } }), ' · bila TZS 0 (wateja 2 waliofutwa) / excl. TZS 0 written off (2)', 'customers with nothing owing are still customers');
  const tiles = APP.split("kpi('Current arrears'")[1].split("kpi('Sales this week'")[0];
  assert.equal((tiles.match(/woLeftNote_\(c\)/g) || []).length, 1, 'the arrears card asks for the shillings');
  assert.equal((tiles.match(/woLeftNote_\(c, true\)/g) || []).length, 1, 'and the Defaulters card for the customers');
});

/* ======================================================================================================================================================================
   THE SECOND READER'S FINDINGS ON THE FIRST BUILD (handbook Part 176, addendum 1): the card must not say "left out" when the totals cannot take it (A5, c-int-1), and Confirm acts on
   what was SAVED (c-int-7).
   ====================================================================================================================================================================== */
const NO095 = { on: false, why: 'missing', file: 'db/RUN-ME-095', note: W.NOTE_CELLS };
const LATE = { on: false, why: 'failed', file: 'db/RUN-ME-095', note: W.NOTE_CELLS_LATE };
const TOOK = { on: true, state: 'ok', date: '2026-11-27', arrears: 1000000, customers: 1, teams: [{ team: 'KONGOWE', arrears: 1000000, customers: 1 }] };

test('A CONFIRMED CARD SAYS "LEFT OUT" ONLY WHEN THE TOTALS CAN TAKE IT: without RUN-ME-095 it says so, naming the file; when the function did not answer it says look again (finding A5)', () => {
  const { win } = load();
  const took = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: CONFIRMED(), leftOut: TOOK }));
  assert.match(took, /left out of the team's total/);
  const old = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: CONFIRMED() }));
  assert.match(old, /left out of the team's total/, 'an answer with no word about it is read as it always was');
  const no = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: CONFIRMED(), leftOut: NO095 }));
  assert.ok(!/left out of the team's total/.test(no) && !/limeondolewa kwenye jumla ya timu/.test(no), 'it does NOT say the arrears are left out');
  assert.match(no, /RUN-ME-095-write-off-left-out-of-totals\.sql/); assert.match(no, /nothing is left out of the teams(?:'|&#39;) totals yet/);
  const late = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: CONFIRMED(), leftOut: LATE }));
  assert.ok(!/left out of the team's total/.test(late) && !/run db\/RUN-ME-095/.test(late), 'a function that is there and did not answer is not "run the file"');
  assert.match(late, /did not answer just now/);
  const markup = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: CONFIRMED(), leftOut: { ...NO095, note: '<b>x</b>' } }));
  assert.ok(markup.includes('&lt;b&gt;x&lt;/b&gt;') && !markup.includes('<b>x</b>'), 'the note is drawn as text');
});

test('BEFORE THE FIRST CONFIRMATION the admin is told, under the button, that the totals cannot take it yet; and the dialog says it too (finding A5)', async () => {
  const { win, calls, confirms, els, host } = load({ writeoffConfirm: CASE({ canConfirm: true, case: true, row: CONFIRMED(), leftOut: NO095 }) });
  const html = win.woSectionHtml_(CASE({ canConfirm: true, case: true, row: DIRECT(), leftOut: NO095 }));
  assert.match(html, /id="woConfirm"/);
  assert.ok(!/leaves the team's total/.test(html), 'it does not promise that TZS 1,000,000 leaves the total');
  assert.match(html, /RUN-ME-095/); assert.match(html, /ticks na faili zitafungwa|ticks and papers are locked/i);
  win.woDraw_(host, CASE({ canConfirm: true, case: true, row: DIRECT(), leftOut: NO095 }));
  win.__confirm = true;
  await CLICK(els, 'woConfirm');
  assert.ok(!/will be left out of the team's total/.test(confirms[0]) && /RUN-ME-095/.test(confirms[0]), 'the dialog does not say it will be left out: ' + confirms[0]);
  assert.equal(calls.length, 1, 'and it can still be confirmed: the confirmation is saved either way');
});

test('THE TOAST AFTER A CONFIRMATION SAYS WHETHER ANY TOTAL HAS CHANGED: "Confirmed" alone only when the totals took it (finding A5)', async () => {
  const ok = load({ writeoffConfirm: CASE({ canConfirm: true, case: true, row: CONFIRMED(), leftOut: TOOK }) });
  ok.win.woDraw_(ok.host, CASE({ canConfirm: true, case: true, row: DIRECT(), leftOut: TOOK }));
  await CLICK(ok.els, 'woConfirm');
  assert.deepEqual(ok.toasts[0], ['Imethibitishwa. / Confirmed.', false]);
  const no = load({ writeoffConfirm: CASE({ canConfirm: true, case: true, row: CONFIRMED(), leftOut: NO095 }) });
  no.win.woDraw_(no.host, CASE({ canConfirm: true, case: true, row: DIRECT(), leftOut: TOOK }));
  await CLICK(no.els, 'woConfirm');
  assert.match(no.toasts[0][0], /Confirmed, but no total has changed/); assert.match(no.toasts[0][0], /RUN-ME-095/); assert.equal(no.toasts[0][1], true, 'and it is the colour of a thing that needs doing');
  /* A READ THAT FAILED is not a file that was not run: the owner who has run RUN-ME-095 is told the database did not answer, and is not sent to run it again (finding A6). */
  const late = load({ writeoffConfirm: CASE({ canConfirm: true, case: true, row: CONFIRMED(), leftOut: LATE }) });
  late.win.woDraw_(late.host, CASE({ canConfirm: true, case: true, row: DIRECT(), leftOut: TOOK }));
  await CLICK(late.els, 'woConfirm');
  assert.match(late.toasts[0][0], /did not answer just now/); assert.doesNotMatch(late.toasts[0][0], /RUN-ME-095/, 'it does not blame the file'); assert.equal(late.toasts[0][1], true);
});

test('CONFIRM ACTS ON WHAT WAS SAVED: a tick or a comment not saved yet on the checklist above is said, and nothing is sent (finding c-int-7)', async () => {
  const { win, calls, toasts, confirms, els, host } = load({ writeoffConfirm: CASE({ canConfirm: true, case: true, row: CONFIRMED() }) });
  win.woDraw_(host, CASE({ canConfirm: true, case: true, row: DIRECT({ comment: 'Amefariki' }) }));
  win.__confirm = true;
  win.__unsaved = true;                                   // the checklist (public/mod/extra.js) says its ticks or comment are not what was saved
  await CLICK(els, 'woConfirm');
  assert.equal(calls.length, 0, 'nothing was sent'); assert.equal(confirms.length, 0, 'and the person was not even asked to confirm');
  assert.match(toasts[0][0], /Hifadhi mabadiliko ya orodha kwanza|Save the checklist changes first/); assert.equal(toasts[0][1], true);
  await CLICK(els, 'woConfirm');
  assert.equal(calls.length, 0); assert.equal(toasts.length, 2, 'the same words again');
  win.__unsaved = false;                                  // as saved, it goes
  await CLICK(els, 'woConfirm');
  assert.equal(calls.length, 1); assert.equal(calls[0][0], 'writeoffConfirm');
  // the checklist's module not loaded at all (it always is, for a holder, but a block must not depend on it)
  const bare = load({ writeoffConfirm: CASE({ canConfirm: true, case: true, row: CONFIRMED() }) });
  bare.win.xfUnsaved_ = undefined; bare.win.xfCard_ = undefined;
  bare.win.woDraw_(bare.host, CASE({ canConfirm: true, case: true, row: DIRECT() }));
  bare.win.__confirm = true;
  await CLICK(bare.els, 'woConfirm');
  assert.equal(bare.calls.length, 1, 'with no checklist module there is nothing unsaved to protect');
});

test('THE CONFIRMED TILE AND NOTE SAY THE NEWEST DECK\'S FIGURE, AND NOUGHT WHEN THE CONFIRMED CUSTOMERS HAVE LEFT IT; a function that did not answer is look again, not run the file (findings F9, A6)', () => {
  const { win } = load();
  assert.match(win.woConfSub_({ leftOut: { on: true, date: '2026-11-28', arrears: 0, customers: 0, teams: [] } }, 2), /hakuna kwenye faili la 2026-11-28|nothing left out of the deck of 2026-11-28/);
  assert.match(win.woConfSub_({ leftOut: TOOK }, 1), /\(faili la 2026-11-27\)/);
  assert.match(win.woConfSub_({ leftOut: LATE }, 1), /did not answer just now/); assert.ok(!/RUN-ME-095/.test(win.woConfSub_({ leftOut: LATE }, 1)));
  assert.match(win.woConfSub_({ leftOut: NO095 }, 1), /run db\/RUN-ME-095/);
  assert.match(win.woLeftOutNote_({ on: true, date: '2026-11-28', arrears: 0, customers: 0, teams: [] }), /Nothing is left out of the deck of <b>2026-11-28<\/b>/);
  assert.match(win.woLeftOutNote_(LATE), /did not answer just now/);
});

test('THE WEEKLY REPORT AND THE LEADER REPORTS SAY WHAT THE WRITE-OFFS TOOK OUT, in the small print of their arrears (finding A2)', () => {
  const app = fs.readFileSync(path.join(ROOT, 'public/app.html')), reports = fs.readFileSync(path.join(ROOT, 'public/mod/reports.js'), 'utf8');
  assert.ok(app.includes("woLeftNote_({ writtenOff: { arrears: d.teamTotals.writtenOff, customers: d.teamTotals.writtenOffN } })"), 'the weekly report\'s debt board');
  assert.match(reports, /woLeftNote_\(\{ writtenOff: \{ arrears: t\.writtenOff, customers: t\.writtenOffN \} \}\)/, 'the leader reports\' Current arrears tile');
});
