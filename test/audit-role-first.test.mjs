// THE AUDIT LOG IS BROWSED BY ROLE FIRST, THEN BY THE PEOPLE OF THAT ROLE (handbook Part 245; ledger A112).
//   "Auditlog tab shouldn't sort by users but roles, which next my continue to users in it" -- the owner, 19 Dec 2026.
// The module's own code (public/mod/reports.js, from the helpers to the end of VIEWS.audit) is RUN here on stand-ins for the page's helpers and
// FED THE REAL ANSWER of the real auditLog function (portalApi over the fake database): which roles the box offers and with how many acts, which
// people the person box lists for each choice, what a role pick does (the filter, the person cleared when they are not of the role, the head made
// again, the remembered screen told, one repaint, the focus kept), that nothing is asked of the server for it, and that a screen drawn again for
// other dates clears a role or a person the window no longer holds.
// tools/browser-checks/portal-audit-role.mjs does the same on the real page in a real browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { CARDS } = await import('../api/_lib/claudian-cards-data.js');

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const rep = read('public/mod/reports.js'), app = read('public/app.html');
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
const A = rep.indexOf('/* THE AUDIT LOG IS BROWSED BY ROLE FIRST'), B = rep.indexOf('VIEWS.audit = function(){');
const Z = rep.indexOf('/* "put their live location link on their rows');
assert.ok(A > 0 && B > A && Z > B, 'the Audit log\'s code is where it is expected, in the reports module, above the Officer locations screen');
const CODE = rep.slice(A, Z), HELPERS = rep.slice(A, B);

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const money = n => Number(n || 0).toLocaleString('en-US');

const NOW = Date.parse('2026-12-20T09:00:00Z');
const ADMIN = { code: 'ZZ-ADMIN', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
const row = (at, name, role, action, ok = true, extra = {}) => ({ at, actor_code: 'CODE-' + name, actor_name: name, actor_role: role, action, ref: null, team: null, subject: null, ok, error: ok ? null : 'refused', ms: 5, ...extra });
// Made-up people. One role is written three ways, one person acts as two roles, one act has no role, one has no name, one person is called "constructor".
const LOG = [
  row('2026-12-20T08:50:00Z', 'ASHA L', 'LEGAL', 'demandNoticeAdd'),
  row('2026-12-20T08:40:00Z', 'CHIKU L', ' legal ', 'demandNoticeAdd'),
  row('2026-12-20T08:30:00Z', 'BARAKA C', 'PMO COLLECTION', 'adjustmentRecord'),
  row('2026-12-20T08:20:00Z', 'ZAWADI L', 'Legal', 'demandNoticeAdd', false),
  row('2026-12-20T08:10:00Z', 'FATUMA G', 'GMO', 'saveTeam'),
  row('2026-12-20T08:05:00Z', 'FATUMA G', 'MANAGER', 'saveTeam'),
  row('2026-12-20T08:00:00Z', 'DAUDI A', 'ADMIN', 'settingSet'),
  row('2026-12-20T07:50:00Z', 'GODI N', '', 'saveTeam'),
  row('2026-12-20T07:40:00Z', '', 'ADMIN', 'settingSet'),
  row('2026-12-20T07:30:00Z', 'constructor', 'pmo   collection', 'adjustmentRecord'),
];
const book = () => ({ settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], audit_log: LOG.map(r => ({ ...r })), access_codes: [], teams: [], roles: [] });

/** The module in a context of its own, with stand-ins for what the page gives it. Anything that would start something the test did not
    expect (a call of the server, a second repaint) is counted, and `asked` holds every call srv received. */
function screen({ answer, asked = [], S: s0 } = {}) {
  const calls = { paint: [], focus: 0, srv: asked };
  const box = { focus() { calls.focus++; } };
  const ctx = {
    S: s0 || { args: {}, filters: {}, rows: [], cols: [], foot: '', sort: null, sort2: null, asc: true, asc2: false },
    HEAD: '', VIEWS: {}, esc, money,
    kpi: (l, v, s, cls) => '<div class="kpi' + (cls ? ' ' + cls : '') + '"><div class="l">' + esc(l) + '</div><div class="v">' + esc(v) + '</div><div class="s">' + esc(s || '') + '</div></div>',
    bar: html => '<div class="bar">' + html + '</div>',
    col: (key, label, kind) => ({ key, label, kind: kind || 'text' }),
    today: () => '2026-12-20',
    srv: (fn, args) => { calls.srv.push({ fn, args }); return Promise.resolve(answer); },
    paint: keep => { calls.paint.push(keep); },
    VC: { store: {}, key: 'audit|' },
    document: { getElementById: id => (id === 'auRole' ? box : null) },
    JSON, Object, Array, String, Number, Date,
  };
  vm.createContext(ctx); vm.runInContext(CODE, ctx);
  return { ctx, calls };
}
const GRANTED = { code: 'ZZ-G', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE'], tabs: ['audit'] };          // the Audit tab ticked for a role: it reads who did what, never a code
const realAnswer = async (args = {}, user = ADMIN) => portalApi(fakeDb(book()), user, 'auditLog', { limit: 300, actor: '', action: '', from: '', to: '', ...args }, NOW);
const roleOptions = html => [...(/<select id="auRole"[^>]*>([\s\S]*?)<\/select>/.exec(html) || [])[1].matchAll(/<option value="([^"]*)"( selected)?>([^<]*)<\/option>/g)].map(m => ({ value: m[1], on: !!m[2], text: m[3] }));
const personBox = html => /<select data-filter="actor_name"[^>]*>([\s\S]*?)<\/select>/.exec(html)[1];
const personOptions = html => [...personBox(html).matchAll(/<option value="([^"]*)"( selected)?>([^<]*)<\/option>/g)].map(m => ({ value: m[1], on: !!m[2] }));

test('a role is read blanks run together, in any case, and a blank one is named', () => {
  const { ctx } = screen();
  assert.equal(ctx.auRoleKey_('Legal'), 'LEGAL');
  assert.equal(ctx.auRoleKey_(' legal '), 'LEGAL');
  assert.equal(ctx.auRoleKey_('pmo   collection'), 'PMO COLLECTION');
  assert.equal(ctx.auRoleKey_(''), '(hakuna cheo / no role)');
  assert.equal(ctx.auRoleKey_(null), '(hakuna cheo / no role)');
  assert.equal(ctx.auRoleKey_(undefined), '(hakuna cheo / no role)');
  assert.equal(ctx.auRoleKey_('   '), '(hakuna cheo / no role)');
  assert.equal(ctx.auRoleKey_(7), '7', 'a role that is not text is read as text, never thrown at');
});

test('the groups of the REAL answer: roles A to Z (the named blank role sorts first), the people A to Z, the counts of acts', async () => {
  const d = await realAnswer();
  assert.equal(d.available, true);
  assert.equal(d.rows.length, LOG.length, 'the real function answers every row of the window');
  const { ctx } = screen();
  const g = JSON.parse(JSON.stringify(ctx.auGroups_(d.rows)));
  assert.deepEqual(g.map(x => x.role), ['(hakuna cheo / no role)', 'ADMIN', 'GMO', 'LEGAL', 'MANAGER', 'PMO COLLECTION']);
  assert.deepEqual(g.map(x => x.n), [1, 2, 1, 3, 1, 2]);
  const by = Object.fromEntries(g.map(x => [x.role, x.people]));
  assert.deepEqual(by.ADMIN, [{ name: 'DAUDI A', n: 1 }], 'an act with no name makes no person');
  assert.deepEqual(by.LEGAL, [{ name: 'ASHA L', n: 1 }, { name: 'CHIKU L', n: 1 }, { name: 'ZAWADI L', n: 1 }], 'three spellings of one role are one role, the people A to Z');
  assert.deepEqual(by['PMO COLLECTION'], [{ name: 'BARAKA C', n: 1 }, { name: 'constructor', n: 1 }], 'a person called constructor is a person like any other, in A to Z order without regard to case');
  assert.deepEqual(by['(hakuna cheo / no role)'], [{ name: 'GODI N', n: 1 }]);
  assert.deepEqual(by.GMO, [{ name: 'FATUMA G', n: 1 }]);
  assert.deepEqual(by.MANAGER, [{ name: 'FATUMA G', n: 1 }], 'a person who acted as two roles stands under both');
  // The groups equal a model written again with plain loops.
  const model = {};
  d.rows.forEach(r => { const k = String(r.actor_role || '').replace(/\s+/g, ' ').trim().toUpperCase() || '(hakuna cheo / no role)'; model[k] = (model[k] || 0) + 1; });
  assert.deepEqual(Object.fromEntries(g.map(x => [x.role, x.n])), model);
});

test('names every object has are people and roles like any other', () => {
  const { ctx } = screen();
  const rows = ['__proto__', 'toString', 'hasOwnProperty', 'constructor'].map((n, i) => ({ actor_name: n, actor_role: i % 2 ? 'CONSTRUCTOR' : '__proto__' }));
  const g = JSON.parse(JSON.stringify(ctx.auGroups_(rows)));
  assert.equal(g.length, 2);
  assert.equal(g.reduce((a, x) => a + x.n, 0), 4);
  assert.deepEqual(g.flatMap(x => x.people.map(p => p.name)).sort(), ['__proto__', 'constructor', 'hasOwnProperty', 'toString']);
  assert.equal(({}).polluted, undefined, 'nothing was written onto Object.prototype');
});

test('a name with blanks round it is one person, offered as the core compares it (trimmed), and the count is the acts', () => {
  const { ctx } = screen();
  const g = JSON.parse(JSON.stringify(ctx.auGroups_([
    { actor_name: ' ASHA L ', actor_role: 'LEGAL' }, { actor_name: 'ASHA L', actor_role: 'legal' }, { actor_name: '   ', actor_role: 'LEGAL' }, { actor_name: null, actor_role: 'LEGAL' }])));
  assert.deepEqual(g, [{ role: 'LEGAL', n: 4, people: [{ name: 'ASHA L', n: 2 }] }]);
  assert.equal(g[0].people[0].name, 'ASHA L'.trim(), 'the core narrows on String(row value).trim() === the box value: the box offers the trimmed name');
  // People stand A to Z without regard to case: a small-letter name is not sent after every capital one.
  const mixed = JSON.parse(JSON.stringify(ctx.auGroups_([
    { actor_name: 'BARAKA C', actor_role: 'LEGAL' }, { actor_name: 'amina j', actor_role: 'LEGAL' }, { actor_name: 'Chiku L', actor_role: 'LEGAL' }, { actor_name: 'ZAWADI L', actor_role: 'LEGAL' }])));
  assert.deepEqual(mixed[0].people.map(p => p.name), ['amina j', 'BARAKA C', 'Chiku L', 'ZAWADI L']);
});

test('the role box offers every role with its count, the one chosen marked, and sits before the person box in the head', async () => {
  const d = await realAnswer();
  const { ctx } = screen();
  ctx.S.filters.actor_role_g = 'LEGAL';
  const html = ctx.auHead_(d);
  const opts = roleOptions(html);
  assert.deepEqual(opts.map(o => o.value), ['', '(hakuna cheo / no role)', 'ADMIN', 'GMO', 'LEGAL', 'MANAGER', 'PMO COLLECTION']);
  assert.deepEqual(opts.map(o => o.text.replace(/ \(\d+\)$/, '')), ['Vyeo vyote / Every role', '(hakuna cheo / no role)', 'ADMIN', 'GMO', 'LEGAL', 'MANAGER', 'PMO COLLECTION']);
  assert.equal(opts.find(o => o.value === 'LEGAL').text, 'LEGAL (3)');
  assert.deepEqual(opts.filter(o => o.on).map(o => o.value), ['LEGAL']);
  assert.ok(html.indexOf('id="auRole"') < html.indexOf('data-filter="actor_name"'), 'the role comes first, the person follows it');
  assert.ok(!/<select id="auRole"[^>]*data-filter/.test(html), 'the role box carries no data-filter: the core would replace its onchange, and the person box would never follow it');
  assert.match(html, /<select id="auRole"[^>]*onchange="auRolePick_\(this\.value\)"/);
  assert.match(html, /onclick="auByRole_\(\)"/);
  assert.match(html, /Vyeo \/ Roles/, 'a tile says how many roles acted');
});

test('the person box lists the people of the chosen role, or, with no role chosen, every person under their role', async () => {
  const d = await realAnswer();
  const { ctx } = screen();
  // No role chosen: optgroups, a person who acted as two roles marked once.
  ctx.S.filters.actor_name = 'FATUMA G';
  let html = ctx.auHead_(d);
  const box = personBox(html);
  assert.deepEqual([...box.matchAll(/<optgroup label="([^"]*)"/g)].map(m => m[1]), ['(hakuna cheo / no role)', 'ADMIN', 'GMO', 'LEGAL', 'MANAGER', 'PMO COLLECTION']);
  const all = personOptions(html);
  assert.equal(all[0].value, '');
  assert.deepEqual(all.filter(o => o.on).map(o => o.value), ['FATUMA G'], 'the person who stands under two roles is marked once');
  assert.equal(all.filter(o => o.value === 'FATUMA G').length, 2, 'and offered under both');
  // A role chosen: its people only, no optgroup.
  ctx.S.filters.actor_role_g = 'LEGAL'; ctx.S.filters.actor_name = '';
  html = ctx.auHead_(d);
  assert.ok(!/<optgroup/.test(personBox(html)));
  assert.deepEqual(personOptions(html).map(o => o.value), ['', 'ASHA L', 'CHIKU L', 'ZAWADI L']);
  ctx.S.filters.actor_role_g = '(hakuna cheo / no role)';
  assert.deepEqual(personOptions(ctx.auHead_(d)).map(o => o.value), ['', 'GODI N']);
  ctx.S.filters.actor_role_g = 'ADMIN';
  assert.deepEqual(personOptions(ctx.auHead_(d)).map(o => o.value), ['', 'DAUDI A']);
});

test('what a person typed is drawn as text in every box of the head', () => {
  const { ctx } = screen();
  const hostile = [{ at: '2026-12-20T08:00:00Z', actor_name: '"><img src=x onerror=alert(1)>', actor_role: '"><script>x()</script>', action: 'a<b', ok: true }];
  const html = ctx.auHead_({ rows: hostile, count: 1, available: true, actors: ['"><img src=x onerror=alert(1)>'], actions: ['a<b'] });
  assert.ok(!/<img |<script>/i.test(html), 'no tag from the data reaches the head');
  assert.match(html, /&quot;&gt;&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('picking a role narrows through the core filter, clears a person who is not of it, makes the head again, tells the remembered screen, repaints once and keeps the focus', async () => {
  const d = await realAnswer();
  const answerRows = d.rows;
  const { ctx, calls } = screen({ answer: d });
  await ctx.VIEWS.audit();
  assert.equal(ctx.S.filters.actor_role_g || '', '');
  ctx.S.filters.actor_name = 'BARAKA C';                    // the person was picked first (the core's own box)
  ctx.VC.store['audit|'] = { head: 'old head', filters: {} };
  const asked = calls.srv.length;
  ctx.auRolePick_('LEGAL');                                 // BARAKA C acted as PMO COLLECTION, not LEGAL
  assert.equal(ctx.S.filters.actor_role_g, 'LEGAL');
  assert.equal(ctx.S.filters.actor_name, '', 'a person who is not of the role just chosen is cleared, never left over an empty table');
  assert.deepEqual(personOptions(ctx.HEAD).map(o => o.value), ['', 'ASHA L', 'CHIKU L', 'ZAWADI L'], 'the head is made again: the person box lists the people of the role');
  assert.deepEqual(roleOptions(ctx.HEAD).filter(o => o.on).map(o => o.value), ['LEGAL']);
  assert.equal(ctx.VC.store['audit|'].head, ctx.HEAD, 'the remembered screen is told: a return to the tab finds the same boxes');
  assert.deepEqual(ctx.VC.store['audit|'].filters, { actor_role_g: 'LEGAL', actor_name: '' });
  assert.deepEqual(calls.paint, [true], 'one repaint, in place (keep the scroll)');
  assert.equal(calls.focus, 1, 'the focus goes back to the role box (the repaint made a new one)');
  assert.equal(calls.srv.length, asked, 'nothing is asked of the server for a role');
  assert.strictEqual(ctx.S.rows, answerRows, 'the rows are the answer\'s own, none rebuilt');
  // A person who IS of the role stays.
  ctx.S.filters.actor_name = 'ZAWADI L';
  ctx.auRolePick_('LEGAL');
  assert.equal(ctx.S.filters.actor_name, 'ZAWADI L');
  // Back to every role.
  ctx.auRolePick_('');
  assert.equal(ctx.S.filters.actor_role_g, '');
  assert.equal(ctx.S.filters.actor_name, 'ZAWADI L', 'with no role chosen every person is on the list');
  assert.equal(calls.srv.length, asked);
});

test('a role pick made before the screen has its answer does not throw and leaves the head alone', () => {
  const { ctx, calls } = screen();
  ctx.HEAD = 'what the remembered screen drew';
  ctx.S.rows = [];
  ctx.auRolePick_('LEGAL');
  assert.equal(ctx.HEAD, 'what the remembered screen drew', 'with nothing to make the head from, it is left as it was and the quiet refresh draws the right one');
  assert.equal(ctx.S.filters.actor_role_g, 'LEGAL');
  assert.deepEqual(calls.paint, [true]);
});

test('"arrange by role" sets the core\'s two-level sort, role then person, and repaints in place; it asks the server nothing', () => {
  const { ctx, calls } = screen();
  ctx.auByRole_();
  assert.equal(ctx.S.sort, 'actor_role');
  assert.equal(ctx.S.asc, true);
  assert.equal(ctx.S.sort2, 'actor_name');
  assert.equal(ctx.S.asc2, true);
  assert.deepEqual(calls.paint, [true]);
  assert.equal(calls.srv.length, 0);
});

test('the screen: first open is today, the rows carry the role key, the head is the new one, and the columns and foot are as they were', async () => {
  const d = await realAnswer({}, GRANTED);
  const { ctx, calls } = screen({ answer: d });
  await ctx.VIEWS.audit();
  assert.deepEqual(calls.srv.map(c => c.fn), ['auditLog']);
  assert.deepEqual(JSON.parse(JSON.stringify(calls.srv[0].args)), { limit: 300, actor: '', action: '', from: '2026-12-20', to: '2026-12-20' });
  assert.equal(ctx.S.rows.length, LOG.length);
  assert.deepEqual([...new Set(ctx.S.rows.map(r => r.actor_role_g))].sort(), ['(hakuna cheo / no role)', 'ADMIN', 'GMO', 'LEGAL', 'MANAGER', 'PMO COLLECTION']);
  assert.deepEqual(Array.from(ctx.S.cols.map(c => c.key)), ['at', 'actor_name', 'actor_role', 'action', 'ok', 'team', 'ref', 'subject', 'error', 'ms']);
  const roleCol = ctx.S.cols.find(c => c.key === 'actor_role');
  assert.deepEqual(Array.from(ctx.S.rows.map(r => roleCol.get(r))), Array.from(ctx.S.rows.map(r => r.actor_role_g)), 'the Role column reads the role the way the box does, so the rows, the box and the arrangement agree on what a role is');
  assert.equal(roleCol.get({ at: '2026-12-20T08:00:00Z', actor_role: ' legal ' }), 'LEGAL', 'an act that was never given its key is read the same way');
  const resCol = ctx.S.cols.find(c => c.key === 'ok');
  assert.equal(resCol.get({ at: 'x', ok: false }), 'REFUSED');
  assert.equal(resCol.get({ at: 'x', ok: true }), 'OK');
  // The totals row the core adds under the table carries only the sum of the numeric column: it is not an act and says nothing under Role or Result.
  assert.equal(roleCol.get({ ms: 63 }), '', 'the totals row has no role (it read "no role" before)');
  assert.equal(resCol.get({ ms: 63 }), '', 'and no result (it read a red REFUSED)');
  assert.match(ctx.S.foot, /no amounts, no phone numbers, no comment text/);
  assert.match(ctx.S.foot, /Access codes are hidden/, 'a reader who is not a full admin is told the codes are hidden');
  const full = screen({ answer: await realAnswer() });
  await full.ctx.VIEWS.audit();
  assert.ok(!/Access codes are hidden/.test(full.ctx.S.foot), 'a full admin is not told so');
  const kp = [...ctx.HEAD.matchAll(/<div class="l">([^<]*)<\/div><div class="v">([^<]*)</g)].map(m => m[1] + '=' + m[2]);
  assert.deepEqual(kp, ['Matendo / Actions=10', 'Yaliyoshindwa / Refused=1', 'Watu / People=8', 'Vyeo / Roles=6']);
  assert.match(ctx.HEAD, /<input type="date" data-arg="from" value="2026-12-20">/);
  assert.match(ctx.HEAD, /<div class="s">opens newest first<\/div>/, 'the first tile says how the log opens');
  // Dates the reader cleared on purpose stay cleared.
  const again = screen({ answer: d });
  again.ctx.S.args = { from: '', to: '' };
  await again.ctx.VIEWS.audit();
  assert.deepEqual(JSON.parse(JSON.stringify(again.calls.srv[0].args)), { limit: 300, actor: '', action: '', from: '', to: '' });
});

test('a screen drawn again for other dates clears a role or a person the window no longer holds, and keeps one it still holds', async () => {
  const d = await realAnswer();
  const keep = screen({ answer: d });
  keep.ctx.S.filters.actor_role_g = 'LEGAL'; keep.ctx.S.filters.actor_name = 'ASHA L';
  await keep.ctx.VIEWS.audit();
  assert.equal(keep.ctx.S.filters.actor_role_g, 'LEGAL');
  assert.equal(keep.ctx.S.filters.actor_name, 'ASHA L');
  const gone = screen({ answer: d });
  gone.ctx.S.filters.actor_role_g = 'CREDIT ANALYST'; gone.ctx.S.filters.actor_name = 'NOBODY HERE';
  await gone.ctx.VIEWS.audit();
  assert.equal(gone.ctx.S.filters.actor_role_g, '', 'a role with no act in the window is cleared (an empty table would read as "nobody did anything")');
  assert.equal(gone.ctx.S.filters.actor_name, '', 'and so is a person who is not in the window');
  const mismatch = screen({ answer: d });
  mismatch.ctx.S.filters.actor_role_g = 'ADMIN'; mismatch.ctx.S.filters.actor_name = 'ASHA L';       // both exist, but not together
  await mismatch.ctx.VIEWS.audit();
  assert.equal(mismatch.ctx.S.filters.actor_role_g, 'ADMIN');
  assert.equal(mismatch.ctx.S.filters.actor_name, '', 'a person who is not of the chosen role is cleared');
});

test('a log that is not set up, or has nothing in the window, still draws its head, with no role to offer', async () => {
  const empty = screen({ answer: { rows: [], count: 0, available: true, codesHidden: false, note: null, actors: [], actions: [] } });
  await empty.ctx.VIEWS.audit();
  assert.deepEqual(roleOptions(empty.ctx.HEAD).map(o => o.value), ['']);
  assert.deepEqual(personOptions(empty.ctx.HEAD).map(o => o.value), ['']);
  const none = screen({ answer: { rows: [], count: 0, available: false, codesHidden: true, note: 'the audit table does not exist yet', actors: [], actions: [] } });
  await none.ctx.VIEWS.audit();
  assert.match(none.ctx.HEAD, /note bad/);
  assert.match(none.ctx.HEAD, /not set up yet/);
});

test('the core\'s own pieces this relies on are there: a data-filter narrows on the row property of its name, and the boxes are wired at every paint', () => {
  const filtered = app.slice(app.indexOf('function filtered(){'), app.indexOf('function customOrder'));
  assert.match(filtered, /Object\.keys\(S\.filters\)\.forEach\(function\(k\)\{\s*if \(k==='team' \|\| k==='status' \|\| !S\.filters\[k\]\) return;\s*rows = rows\.filter\(function\(r\)\{ return String\(r\[k\]==null\?'':r\[k\]\)\.trim\(\) === S\.filters\[k\]; \}\);/,
    'any other data-filter="x" narrows on the property x of each row: actor_role_g is such a property');
  const wire = app.slice(app.indexOf('function wireBar(){'), app.indexOf('function wireBar(){') + 9000);
  assert.match(wire, /querySelectorAll\('\[data-filter\]'\)[\s\S]{0,400}S\.filters\[which\] = el\.value/, 'the person box is wired by the core and stores its choice');
  // The sort the button uses is the core's own: two levels, found by column key.
  const sorted = app.slice(app.indexOf('function sorted(rows){'), app.indexOf('function sortBarHtml'));
  assert.match(sorted, /S\.cols\.filter\(function\(x\)\{ return x\.key===S\.sort; \}\)/);
  assert.match(sorted, /S\.cols\.filter\(function\(x\)\{ return x\.key===S\.sort2; \}\)/);
});

test('the code stays ES5 (older Android web views read this module), says what it is for, and makes no request of its own for a role', () => {
  const code = stripComments(CODE);
  assert.ok(!/=>/.test(code), 'no arrow function');
  assert.ok(!/\b(const|let)\s/.test(code), 'no const or let');
  assert.ok(!/`/.test(code), 'no template string');
  assert.equal((stripComments(HELPERS).match(/\bsrv\(/g) || []).length, 0, 'the helpers (the role pick and the arrangement) ask the server nothing');
  assert.equal((stripComments(rep.slice(B, Z)).match(/\bsrv\(/g) || []).length, 1, 'the screen asks the server once, for the log, as it always did');
  assert.ok(/Auditlog tab shouldn't sort by users but roles/.test(HELPERS), 'the owner\'s words are in the code\'s comment');
  assert.ok(!/[^\x00-\x7F]/.test(HELPERS), 'the helpers are plain ASCII');
});

test('the Audit log is a READ the page may remember: it is named in READ_FNS, so opening it neither wipes the other screens\' memory nor is itself forgotten', () => {
  const at = app.indexOf('var READ_FNS = {');
  assert.ok(at > 0);
  const list = app.slice(at, app.indexOf('};', at));
  assert.match(list, /\bauditLog:1\b/, 'a read missing from this list made every use of it throw away every remembered screen, and the Audit log was never remembered itself');
});

test('the helper\'s card for the Audit log says what the screen offers now, in the words the page prints', () => {
  const card = CARDS.find(c => c.id === 'admin-audit-log');
  assert.ok(card);
  assert.ok(card.text.length <= 380, 'the card keeps its room (' + card.text.length + ' characters)');
  assert.match(card.text, /pick a role then a person of it/);
  const button = />(Panga kwa cheo \/ Arrange by role)</.exec(HELPERS);
  assert.ok(button, 'the page prints a button of that name');
  assert.match(card.text, /press Arrange by role/, 'the card names the button the page prints');
  assert.match(card.text, /newest first/, 'and still says how the log opens');
});
