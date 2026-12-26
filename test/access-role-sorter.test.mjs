// THE ROLE SORTER ON THE ACCESS CODES CARD (handbook Part 191).
//   "ROLE SORTER AT (Misimbo ya kuingia / Access codes) please." -- the owner, 1 Dec 2026.
// One dropdown in the card's head: choose ONE role and only its codes show, or keep every code and have them stand role by role.
// The module's own code is RUN here on a stand-in page built from the markup the card itself draws: what the dropdown offers, which
// rows show and in what order for each choice, that nothing is rebuilt (the Edit buttons keep the handlers they were given), that the
// choice survives a card drawn again, and that the wiring is safe to run at every paint and reads nothing.
// tools/browser-checks/portal-access-role-sorter.mjs does the same on the real page in a real browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const admin = read('public/mod/admin.js'), app = read('public/app.html');
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
const A = admin.indexOf('/* THE ROLE SORTER ON THE ACCESS CODES CARD'), B = admin.indexOf('VIEWS.settings = function(){');
assert.ok(A > 0 && B > A, 'the sorter\'s code is where it is expected, right above the Settings view');
const CODE = admin.slice(A, B);

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
const money = n => Number(n || 0).toLocaleString('en-US');

/** A stand-in page made from the card's own markup: the dropdown, the count, the body and its rows. It counts what is written to it. */
function pageOf(html) {
  const writes = { moved: 0, display: 0, text: 0, value: 0 };
  const selM = /<select id="acRole"[^>]*>([\s\S]*?)<\/select>/.exec(html);
  assert.ok(selM, 'the card draws the dropdown');
  const options = [...selM[1].matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)].map(m => ({ value: unesc(m[1]), text: unesc(m[2]) }));
  let value = options[0].value;
  const sel = { options, onchange: null, get value() { return value; }, set value(v) { writes.value++; value = String(v); } };
  const bodyM = /<tbody id="acBody">([\s\S]*?)<\/tbody>/.exec(html);
  assert.ok(bodyM, 'the card draws its rows in a body the sorter can find');
  const rows = [...bodyM[1].matchAll(/<tr data-aci="(\d+)" data-acr="([^"]*)">([\s\S]*?)<\/tr>/g)].map(m => {
    let disp = '';
    const cells = [...m[3].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1]);
    return { attrs: { 'data-aci': m[1], 'data-acr': unesc(m[2]) }, cells, name: unesc(cells[0]), btn: { onclick: 'wired by wireForms' },
      getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
      style: { get display() { return disp; }, set display(v) { writes.display++; disp = v; } } };
  });
  const body = { kids: rows.slice(), querySelectorAll(s) { assert.equal(s, 'tr[data-aci]'); return this.kids.slice(); },
    appendChild(tr) { writes.moved++; const i = this.kids.indexOf(tr); assert.ok(i >= 0, 'only rows of this body are moved'); this.kids.splice(i, 1); this.kids.push(tr); return tr; } };
  let text = '';
  const shown = { get textContent() { return text; }, set textContent(v) { writes.text++; text = String(v); } };
  const byId = { acRole: sel, acBody: body, acShown: shown };
  return { sel, body, rows, shown, writes, document: { getElementById: id => byId[id] || null },
    visible: () => body.kids.filter(r => r.style.display !== 'none').map(r => r.name), order: () => body.kids.map(r => r.name) };
}
/** The module's sorter, run in a context of its own with the page's helpers; anything that would START something is not defined, so a
    call of it is a ReferenceError and fails the test. */
function sorter(S = {}) {
  const ctx = { S, esc, money, document: { getElementById: () => null } };
  vm.createContext(ctx); vm.runInContext(CODE, ctx);
  return ctx;
}
const CODES = [
  { code: 'A1', name: 'ASHA L', role: 'LEGAL', teams: ['KONGOWE'] },
  { code: 'B1', name: 'BARAKA C', role: 'PMO COLLECTION', teams: ['MBAGALA'] },
  { code: 'C1', name: 'CHIKU L', role: ' legal ', teams: ['TANDIKA'] },
  { code: 'D1', name: 'DAUDI A', role: 'ADMIN', teams: null },
  { code: 'E1', name: 'ESTA X', role: 'SIMU IMEPOTEA', lost: true, teams: ['HAKUNA'] },
  { code: 'F1', name: 'FATUMA G', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], supervisorName: 'DAUDI A' },
  { code: 'G1', name: 'GODI N', role: '', teams: [] },
  { code: 'H1', name: 'HAMISI C', role: 'Pmo  Collection', teams: ['TANDIKA'] },
];

test('the dropdown offers every role the codes carry, A to Z with its count: blanks and case folded, a blank role named, the lost phones last and never by their mark', () => {
  const c = sorter();
  const opts = JSON.parse(JSON.stringify(c.acRoleOpts_(CODES)));
  assert.deepEqual(opts, [
    { key: '', label: '(hakuna cheo / no role)', n: 1 },
    { key: 'ADMIN', label: 'ADMIN', n: 1 },
    { key: 'GMO', label: 'GMO', n: 1 },
    { key: 'LEGAL', label: 'LEGAL', n: 2 },
    { key: 'PMO COLLECTION', label: 'PMO COLLECTION', n: 2 },
    { key: 'lost', label: 'Simu imepotea / Lost phone', n: 1 },
  ]);
  assert.ok(!JSON.stringify(opts).includes('SIMU IMEPOTEA'), 'a lost phone\'s code stands under the words its chip prints, never under the mark');
  assert.equal(c.acRoleKey_({ role: 'lost' }), 'LOST', 'a role that is really called "lost" is a role like any other: a role\'s key is upper-case, the lost phones\' is not');
  // names every object has are roles like any other
  const odd = JSON.parse(JSON.stringify(c.acRoleOpts_([{ role: 'constructor' }, { role: '__proto__' }, { role: 'toString' }, { role: 'constructor' }])));
  assert.deepEqual(odd.map(o => [o.key, o.n]), [['CONSTRUCTOR', 2], ['TOSTRING', 1], ['__PROTO__', 1]]);
  // the lost phones are last whatever the roles are called: after a role that sorts after their words, and after one whose name begins with a sign
  assert.deepEqual(JSON.parse(JSON.stringify(c.acRoleOpts_([{ role: 'ZONE LEAD' }, { role: 'X', lost: true }, { role: '~TEMP' }, { role: 'ALPHA' }]))).map(o => o.key), ['ALPHA', 'ZONE LEAD', '~TEMP', 'lost']);
  assert.deepEqual(JSON.parse(JSON.stringify(c.acRoleOpts_(null))), []); assert.deepEqual(JSON.parse(JSON.stringify(c.acRoleOpts_([]))), []);
});

/* "I hustle alot to scroll right the (Misimbo ya kuingia / Access codes) table list, please take the teams column list last after edit button"
     -- the owner, 26 Dec 2026 (handbook Part 326). A code can hold twenty teams: the list stood third and pushed the code and Edit off the screen. */
test('THE TEAMS COLUMN IS THE LAST ONE, AFTER THE EDIT BUTTON: the head and every row, a code of twenty teams too; the sorter still finds and moves the rows', () => {
  const c = sorter();
  const twenty = Array.from({ length: 20 }, (_, i) => 'TEAM ' + String(i + 1).padStart(2, '0'));
  const rows = CODES.concat([{ code: 'BIG20', name: 'ZUHURA G', role: 'GMO', teams: twenty }]);
  const html = c.acCard_({ rows });
  const heads = [.../<thead><tr>([\s\S]*?)<\/tr><\/thead>/.exec(html)[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => m[1]);
  assert.deepEqual(heads, ['Name', 'Role', 'Msimamizi / Supervisor', 'Code', '', 'Teams'], 'the head: the supervisor, the code and Edit are in reach, the teams after them');
  const p = pageOf(html);
  assert.equal(p.rows.length, rows.length);
  for (const [i, r] of p.rows.entries()) {
    assert.equal(r.cells.length, heads.length, 'a row has a cell for every heading');
    assert.match(r.cells[4], /^<button class="btn sm ghost" data-code="[^"]*">Badili \/ Edit<\/button>$/, 'the Edit button is the fifth cell');
    assert.equal(r.cells[3], '<code>' + rows[i].code + '</code>', 'the code is before it');
  }
  assert.equal(p.rows[p.rows.length - 1].cells[5], twenty.join(', '), 'the twenty teams are the last cell, whole');
  assert.ok(html.indexOf('data-code="BIG20"') < html.indexOf(twenty.join(', ')), 'and in the page\'s own order the Edit button comes before the list');
  // the sorter reads the rows by their attributes, so a moved column changes nothing for it
  c.document = p.document; c.wireAcRole_();
  p.sel.value = 'R:GMO'; p.sel.onchange();
  assert.deepEqual(p.visible(), ['FATUMA G', 'ZUHURA G'], 'one role chosen: its codes only');
  assert.equal(p.shown.textContent, 'inaonyesha / showing 2 / 9');
  assert.ok(p.rows.every(r => r.btn.onclick === 'wired by wireForms'), 'no row was rebuilt: the Edit buttons keep their handlers');
});

test('the card: the dropdown in its head, the two ways to see every role first, the rows as they were with what the sorter needs on them, everything escaped', () => {
  const c = sorter();
  const html = c.acCard_({ rows: CODES });
  const p = pageOf(html);
  assert.deepEqual(p.sel.options.map(o => o.value), ['', '*', 'R:', 'R:ADMIN', 'R:GMO', 'R:LEGAL', 'R:PMO COLLECTION', 'R:lost']);
  assert.equal(p.sel.options[0].text, 'Vyeo vyote, kwa jina / All roles, by name (8)'); assert.equal(p.sel.options[1].text, 'Vyeo vyote, kwa cheo / All roles, by role (8)');
  assert.equal(p.sel.options[5].text, 'LEGAL (2)'); assert.equal(p.sel.options[7].text, 'Simu imepotea / Lost phone (1)');
  assert.deepEqual(p.rows.map(r => [r.attrs['data-aci'], r.attrs['data-acr'], r.name]),
    [['0', 'LEGAL', 'ASHA L'], ['1', 'PMO COLLECTION', 'BARAKA C'], ['2', 'LEGAL', 'CHIKU L'], ['3', 'ADMIN', 'DAUDI A'], ['4', 'lost', 'ESTA X'], ['5', 'GMO', 'FATUMA G'], ['6', '', 'GODI N'], ['7', 'PMO COLLECTION', 'HAMISI C']]);
  // what the card showed before, it still shows: the role as stored, the teams (ALL when none), the supervisor's NAME, the code, the Edit button by code
  // (the teams are the LAST cell since 26 Dec 2026, after the Edit button: the test below holds the order)
  assert.ok(p.rows[2].cells[1] === ' legal ' && p.rows[3].cells[5] === 'ALL' && p.rows[5].cells[5] === 'KONGOWE, MBAGALA' && p.rows[5].cells[2] === 'DAUDI A');
  assert.equal(p.rows[6].cells[5], 'ALL', 'an EMPTY team list holds every team, as the sign-in reads it (auth.js): the cell says ALL, never a blank');
  assert.ok(/<span class="chip bad">Simu imepotea \/ Lost phone<\/span>/.test(p.rows[4].cells[1]) && p.rows[4].cells[5] === '&mdash;', 'a lost phone\'s row is the chip and a dash, as it was');
  assert.ok(p.rows.every((r, i) => r.cells[3] === '<code>' + CODES[i].code + '</code>' && r.cells[4] === '<button class="btn sm ghost" data-code="' + CODES[i].code + '">Badili / Edit</button>'));
  assert.ok(/<button class="btn sm" id="newCode"[^>]*>\+ Msimbo mpya \/ New code<\/button>/.test(html) && /<a href="\/upload\?admin=1"/.test(html), 'the New code button and the upload link are where they were');
  assert.ok(/<label for="acRole">Cheo \/ Role<\/label>/.test(html) && /<span id="acShown"><\/span>/.test(html));
  // a hostile role or name is text, in the row and in the dropdown
  const bad = c.acCard_({ rows: [{ code: 'X"><b>', name: '<img src=x onerror=alert(1)>', role: '"><script>alert(2)</script>', teams: ['<i>T</i>'] }] });
  assert.ok(!/<script>|<img |<b>|<i>T/.test(bad), 'nothing a code, a name, a role or a team holds becomes markup');
  assert.ok(bad.includes('value="R:&quot;&gt;&lt;SCRIPT&gt;ALERT(2)&lt;/SCRIPT&gt;"') && bad.includes('data-acr="&quot;&gt;&lt;SCRIPT&gt;ALERT(2)&lt;/SCRIPT&gt;"'));
  // nothing to list is still a card with the dropdown
  const none = pageOf(c.acCard_({ rows: [] }));
  assert.deepEqual(none.sel.options.map(o => o.text), ['Vyeo vyote, kwa jina / All roles, by name (0)', 'Vyeo vyote, kwa cheo / All roles, by role (0)']); assert.equal(none.rows.length, 0);
  assert.equal(pageOf(c.acCard_(null)).rows.length, 0); assert.equal(pageOf(c.acCard_({})).rows.length, 0);
});

test('RUN: one role shows its codes only; "by role" stands every code role by role; "by name" puts the list back; rows are hidden and moved, never rebuilt', () => {
  const S = {}, c = sorter(S);
  const p = pageOf(c.acCard_({ rows: CODES }));
  c.document = p.document;
  const names = CODES.map(x => x.name);
  // as it opens: every code, in the order the list arrived (by name), nothing written to the page
  c.wireAcRole_();
  assert.deepEqual(p.visible(), names); assert.equal(p.shown.textContent, '');
  assert.deepEqual(p.writes, { moved: 0, display: 0, text: 0, value: 0 }, 'a card that is already as chosen is left untouched');
  assert.equal(typeof p.sel.onchange, 'function');
  const choose = v => { p.sel.value = v; p.sel.onchange(); };
  // ONE ROLE: its codes only, in name order, and the card says how many of how many
  choose('R:LEGAL');
  assert.equal(S.acRole, 'R:LEGAL', 'the choice is kept for the visit');
  assert.deepEqual(p.visible(), ['ASHA L', 'CHIKU L'], 'the two spellings of one role are one role'); assert.deepEqual(p.order(), names, 'no row was moved');
  assert.equal(p.shown.textContent, 'inaonyesha / showing 2 / 8'); assert.equal(p.writes.moved, 0);
  choose('R:PMO COLLECTION'); assert.deepEqual(p.visible(), ['BARAKA C', 'HAMISI C']); assert.equal(p.shown.textContent, 'inaonyesha / showing 2 / 8');
  choose('R:'); assert.deepEqual(p.visible(), ['GODI N'], 'the codes with no role'); assert.equal(p.shown.textContent, 'inaonyesha / showing 1 / 8');
  choose('R:lost'); assert.deepEqual(p.visible(), ['ESTA X'], 'the lost phones');
  // EVERY ROLE, BY ROLE: no role first, then A to Z, the same role in name order, the lost phones last; nothing hidden, nothing said
  choose('*');
  assert.deepEqual(p.visible(), ['GODI N', 'DAUDI A', 'FATUMA G', 'ASHA L', 'CHIKU L', 'BARAKA C', 'HAMISI C', 'ESTA X']);
  assert.equal(p.shown.textContent, '');
  {
    const odd = [{ code: 'Z1', name: 'A LOST', role: 'X', lost: true }, { code: 'Z2', name: 'B TEMP', role: '~temp' }, { code: 'Z3', name: 'C ZONE', role: 'Zone Lead' }, { code: 'Z4', name: 'D ALPHA', role: 'alpha' }];
    const S2 = { acRole: '*' }, c2 = sorter(S2), q = pageOf(c2.acCard_({ rows: odd }));
    c2.document = q.document; c2.wireAcRole_();
    assert.deepEqual(q.visible(), ['D ALPHA', 'C ZONE', 'B TEMP', 'A LOST'], 'the lost phones stand last by rule, not by how their key happens to sort');
  }
  // a role chosen while the list stands by role: its codes, still in name order
  choose('R:LEGAL'); assert.deepEqual(p.visible(), ['ASHA L', 'CHIKU L']); assert.deepEqual(p.order(), names, 'one role is listed in name order');
  // EVERY ROLE, BY NAME: as it opened
  choose(''); assert.deepEqual(p.visible(), names); assert.equal(p.shown.textContent, '');
  // the rows are the ones the card drew: every Edit button still has what wireForms gave it
  assert.ok(p.rows.every(r => r.btn.onclick === 'wired by wireForms') && p.body.kids.length === 8 && new Set(p.body.kids).size === 8, 'no row was rebuilt, lost or doubled');
});

test('RUN: the wiring is safe at every paint: a second run writes nothing, a card drawn again takes the visit\'s choice, a role that is gone falls back to every role', () => {
  const S = {}, c = sorter(S);
  const p = pageOf(c.acCard_({ rows: CODES }));
  c.document = p.document; c.wireAcRole_();
  p.sel.value = 'R:GMO'; p.sel.onchange();
  const before = { ...p.writes };
  c.wireAcRole_(); c.wireAcRole_(); c.acApply_();
  assert.deepEqual(p.writes, before, 'run again and again (a keystroke in a table search, a repaint), it writes nothing to a card that is already as chosen');
  p.sel.value = '*'; p.sel.onchange();
  const moved = p.writes.moved; c.wireAcRole_();
  assert.equal(p.writes.moved, moved, 'and moves no row of a list that already stands by role');
  // the card is drawn again (a code was saved, the screen was repainted): the dropdown and the rows take the choice of the visit
  const p2 = pageOf(c.acCard_({ rows: CODES }));
  c.document = p2.document; c.wireAcRole_();
  assert.equal(p2.sel.value, '*'); assert.deepEqual(p2.visible()[0], 'GODI N'); assert.deepEqual(p2.visible()[7], 'ESTA X');
  S.acRole = 'R:LEGAL';
  const p3 = pageOf(c.acCard_({ rows: CODES })); c.document = p3.document; c.wireAcRole_();
  assert.equal(p3.sel.value, 'R:LEGAL'); assert.deepEqual(p3.visible(), ['ASHA L', 'CHIKU L']); assert.equal(p3.shown.textContent, 'inaonyesha / showing 2 / 8');
  // the last code of the chosen role is gone (renamed, deleted): every role, by name, and nothing hidden
  const fewer = CODES.filter(x => !/legal/i.test(x.role));
  const p4 = pageOf(c.acCard_({ rows: fewer })); c.document = p4.document; c.wireAcRole_();
  assert.equal(p4.sel.value, ''); assert.deepEqual(p4.visible(), fewer.map(x => x.name)); assert.equal(p4.shown.textContent, '');
  assert.equal(S.acRole, 'R:LEGAL', 'the visit\'s choice itself is not thrown away: the role may come back');
  // a choice that was never a string, or names nothing
  for (const odd of [null, undefined, 7, {}, 'R:NOBODY', 'x']) { S.acRole = odd; const q = pageOf(c.acCard_({ rows: CODES })); c.document = q.document; c.wireAcRole_(); assert.equal(q.sel.value, ''); assert.deepEqual(q.visible(), CODES.map(x => x.name)); }
  // a page with no such card (another screen): nothing happens and nothing throws
  c.document = { getElementById: () => null }; c.wireAcRole_(); c.acApply_();
});

test('the sorter reads nothing and starts nothing; wireForms() runs it at every paint; the portal\'s version moved', () => {
  const code = stripComments(CODE);
  for (const banned of ['srv(', 'fetch(', 'setTimeout', 'setInterval', 'addEventListener', 'innerHTML', '.focus(', 'render(', 'go(', 'toast(', 'localStorage', 'wireForms('])
    assert.ok(!code.includes(banned), 'the sorter does not use ' + banned);
  assert.ok(/\+ acCard_\(ac\)\n/.test(admin), 'Settings draws the card through the one builder');
  assert.equal((admin.match(/<tbody id="acBody">/g) || []).length, 1); assert.equal((admin.match(/Misimbo ya kuingia \/ Access codes'/g) || []).length, 1, 'the card is drawn in one place');
  const wf = stripComments(new RegExp('function wireForms\\([^)]*\\)\\{[\\s\\S]*?\\n\\}\\n').exec(app)[0]);
  assert.ok(/if \(window\.wireAcRole_\) wireAcRole_\(\);/.test(wf), 'wireForms() runs the sorter\'s wiring, when the admin module is loaded');
  /* BUILD is at least the version that shipped the sorter (2026-12-02-a); a later bump keeps it true. It used to pin the one literal, which every later
     front-end change broke (found by the whole suite on 2 Dec, handbook Part 193). */
  const build = (app.match(/var BUILD = '(\d{4}-\d{2}-\d{2}-[a-z])';/) || [])[1];
  assert.ok(build && build >= '2026-12-02-a', 'BUILD moved: the admin module is fetched as /mod/admin.js?v=BUILD (it reads ' + build + ')');
});
