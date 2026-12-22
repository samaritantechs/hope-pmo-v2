// THE ROLE SORTER ON THE FIELD OFFICER ACCOUNTS CARD (handbook Part 280).
//   "I want role sorter at Akaunti za maafisa / Field officer accounts too / In user management tab" -- the owner, 22 Dec 2026.
// The same sorter as the access codes card above it (Part 191), drawn and applied by the same functions: choose ONE role and only its accounts
// show, or keep every account and have them stand role by role. The module's own code is RUN here on a stand-in page built from the markup
// the two cards draw, and the server's list is asked through the real portal door.
// tools/browser-checks/portal-officer-role-sorter.mjs does the same on the real page in a real browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const NOW = Date.parse('2026-12-22T09:00:00Z');
const admin = fs.readFileSync(new URL('../public/mod/admin.js', import.meta.url), 'utf8');
const A = admin.indexOf('/* THE ROLE SORTER ON THE ACCESS CODES CARD'), B = admin.indexOf('VIEWS.settings = function(){');
assert.ok(A > 0 && B > A, 'the sorter and both card builders are where they are expected, right above the Settings view');
const CODE = admin.slice(A, B);

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
const money = n => Number(n || 0).toLocaleString('en-US');

const CARDS = [
  { sel: 'acRole', shown: 'acShown', body: 'acBody', i: 'data-aci', r: 'data-acr', name: 0 },
  { sel: 'ofRole', shown: 'ofShown', body: 'ofBody', i: 'data-ofi', r: 'data-ofr', name: 1 },
];
/** A stand-in page made from the markup of whichever of the two cards is given: the dropdowns, the counts, the bodies and their rows
    (with the S/N cell of the officers' rows). It counts what is written to it. */
function pageOf(html) {
  const byId = {}, cards = {};
  const writes = { moved: 0, display: 0, text: 0, value: 0, sn: 0 };
  for (const card of CARDS) {
    const selM = new RegExp('<select id="' + card.sel + '"[^>]*>([\\s\\S]*?)</select>').exec(html);
    if (!selM) continue;
    const options = [...selM[1].matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)].map(m => ({ value: unesc(m[1]), text: unesc(m[2]) }));
    let value = options[0].value;
    const sel = { options, onchange: null, get value() { return value; }, set value(v) { writes.value++; value = String(v); } };
    const bodyM = new RegExp('<tbody id="' + card.body + '">([\\s\\S]*?)</tbody>').exec(html);
    assert.ok(bodyM, card.sel + ': the card draws its rows in a body the sorter can find');
    const rowRe = new RegExp('<tr ' + card.i + '="(\\d+)" ' + card.r + '="([^"]*)">([\\s\\S]*?)</tr>', 'g');
    const rows = [...bodyM[1].matchAll(rowRe)].map(m => {
      let disp = '';
      const cells = [...m[3].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1]);
      let snText = /<td class="sn">/.test(m[3]) ? cells[0] : null;
      const sn = snText == null ? null : { get textContent() { return snText; }, set textContent(v) { writes.sn++; snText = String(v); } };
      return { attrs: { [card.i]: m[1], [card.r]: unesc(m[2]) }, cells, btn: { onclick: 'wired by wireForms' },
        getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
        querySelector(s) { assert.equal(s, 'td.sn'); return sn; },
        get sn() { return snText; },
        name: unesc(String(cells[card.name]).replace(/<\/?b>/g, '')),
        style: { get display() { return disp; }, set display(v) { writes.display++; disp = v; } } };
    });
    const body = { kids: rows.slice(), querySelectorAll(s) { assert.equal(s, 'tr[' + card.i + ']'); return this.kids.slice(); },
      appendChild(tr) { writes.moved++; const i = this.kids.indexOf(tr); assert.ok(i >= 0, 'only rows of this body are moved'); this.kids.splice(i, 1); this.kids.push(tr); return tr; } };
    let text = '';
    const shown = { get textContent() { return text; }, set textContent(v) { writes.text++; text = String(v); } };
    byId[card.sel] = sel; byId[card.body] = body; byId[card.shown] = shown;
    const visible = () => body.kids.filter(r => r.style.display !== 'none');
    cards[card.sel] = { sel, body, rows, shown, names: () => visible().map(r => r.name), sns: () => visible().map(r => r.sn),
      choose(v) { sel.value = v; sel.onchange(); } };
  }
  return { cards, writes, document: { getElementById: id => byId[id] || null } };
}
/** The module's sorter, run in a context of its own with the page's helpers; anything that would START something is not defined. */
function sorter(S = {}) {
  const ctx = { S, esc, money, document: { getElementById: () => null } };
  vm.createContext(ctx); vm.runInContext(CODE, ctx);
  return ctx;
}

const OFFICERS = [
  { user_id: 'U1', name: 'OFFICER ONE', team: 'KONGOWE', phone: '700000001', role: 'OFFICER', is_leader: false, hasPasscode: true, active: true, signedIn: true, calls: 1234 },
  { user_id: 'U2', name: 'OFFICER TWO', team: 'MBAGALA', phone: '700000002', role: 'BIKE', is_leader: true, hasPasscode: false, active: true, signedIn: true, calls: 0 },
  { user_id: 'U3', name: 'OFFICER THREE', team: '', phone: '700000003', role: ' officer ', is_leader: false, hasPasscode: true, active: false, signedIn: false, calls: 5 },
  { user_id: 'U4', name: 'OFFICER FOUR', team: 'TANDIKA', phone: '700000004', role: null, is_leader: false, hasPasscode: true, active: true, signedIn: false, calls: 0 },
  { user_id: 'U5', name: 'OFFICER FIVE', team: 'TANDIKA', phone: '700000005', role: 'SIMU IMEPOTEA', lost: true, is_leader: false, hasPasscode: false, active: true, signedIn: true, calls: 0 },
];
const CODES = [
  { code: 'K1', name: 'CODE ONE', role: 'LEGAL', teams: ['KONGOWE'] },
  { code: 'K2', name: 'CODE TWO', role: 'GMO', teams: [] },
  { code: 'K3', name: 'CODE THREE', role: 'legal', teams: ['TANDIKA'] },
];
const IN_ORDER = OFFICERS.map(x => x.name);

test('the officer card: the same dropdown in its head, every role the accounts carry with its count, the lost phones last; the rows as they were; everything escaped', () => {
  const c = sorter();
  const html = c.ofCard_({ rows: OFFICERS, count: 5, withoutPasscode: 2 });
  const p = pageOf(html).cards.ofRole;
  assert.deepEqual(p.sel.options.map(o => o.text), ['Vyeo vyote, kwa jina / All roles, by name (5)', 'Vyeo vyote, kwa cheo / All roles, by role (5)',
    '(hakuna cheo / no role) (1)', 'BIKE (1)', 'OFFICER (2)', 'Simu imepotea / Lost phone (1)']);
  assert.deepEqual(p.sel.options.map(o => o.value), ['', '*', 'R:', 'R:BIKE', 'R:OFFICER', 'R:lost']);
  assert.deepEqual(p.rows.map(r => [r.attrs['data-ofi'], r.attrs['data-ofr']]), [['0', 'OFFICER'], ['1', 'BIKE'], ['2', 'OFFICER'], ['3', ''], ['4', 'lost']]);
  // what the card showed before it still shows: S/N, name, team, phone, role and the leader chip, passcode, status, calls, Manage by user id
  assert.deepEqual(p.rows[0].cells, ['1', '<b>OFFICER ONE</b>', 'KONGOWE', '700000001', 'OFFICER', '<span class="chip ok">set</span>',
    '<span class="chip ok">signed in</span>', '1,234', '<button class="btn sm ghost" data-user="U1">Simamia / Manage</button>']);
  assert.equal(p.rows[1].cells[4], 'BIKE <span class="chip">leader</span>');
  assert.equal(p.rows[1].cells[5], '<span class="chip bad">none</span>');
  assert.equal(p.rows[2].cells[6], '<span class="chip bad">off</span>');
  assert.equal(p.rows[3].cells[6], '<span class="chip mut">not signed in</span>');
  assert.ok(html.includes('<div class="card-h">Akaunti za maafisa / Field officer accounts'));
  assert.ok(html.includes('<label for="ofRole">Cheo / Role</label>') && html.includes('<span id="ofShown"></span>'));
  assert.ok(html.includes('<button class="btn sm" id="newOfficer" style="margin-left:8px">+ Afisa mpya / New officer</button>'));
  assert.ok(html.includes('<b>2</b> akaunti bado zinatumia usajili wa zamani'), 'the passcode note is where it was');
  assert.ok(!c.ofCard_({ rows: OFFICERS, withoutPasscode: 0 }).includes('usajili wa zamani'));
  // an empty list, and no answer at all, are still a card
  const none = c.ofCard_({ rows: [] });
  assert.ok(none.includes('<td colspan="9" style="text-align:center;color:var(--mut);padding:20px">Hakuna akaunti bado. / No accounts yet.</td>'));
  assert.deepEqual(pageOf(none).cards.ofRole.sel.options.map(o => o.text), ['Vyeo vyote, kwa jina / All roles, by name (0)', 'Vyeo vyote, kwa cheo / All roles, by role (0)']);
  assert.ok(c.ofCard_(null).includes('No accounts yet.') && c.ofCard_({}).includes('No accounts yet.'));
  // hostile text is text, in the rows and in the dropdown
  const bad = c.ofCard_({ rows: [{ user_id: 'U"><b>', name: '<img src=x onerror=alert(1)>', team: '<i>T</i>', phone: '"><s>', role: '"><script>alert(2)</script>' }] });
  assert.ok(!/<script>|<img |<i>T|<s>|="U"></i.test(bad), 'nothing an account holds becomes markup, in capitals either (the role key is upper-cased)');
  assert.ok(bad.includes('value="R:&quot;&gt;&lt;SCRIPT&gt;ALERT(2)&lt;/SCRIPT&gt;"') && bad.includes('data-user="U&quot;&gt;&lt;b&gt;"'));
});

test('RUN: one role shows its accounts only; "by role" stands them role by role, the lost phones last; the S/N counts the rows as they stand; rows are hidden and moved, never rebuilt', () => {
  const S = {}, c = sorter(S);
  const w = pageOf(c.ofCard_({ rows: OFFICERS }));
  c.document = w.document;
  const p = w.cards.ofRole;
  c.wireAcRole_();
  assert.deepEqual(p.names(), IN_ORDER); assert.deepEqual(p.sns(), ['1', '2', '3', '4', '5']);
  assert.deepEqual(w.writes, { moved: 0, display: 0, text: 0, value: 0, sn: 0 }, 'a card that is already as chosen is left untouched');
  p.choose('R:OFFICER');
  assert.equal(S.ofRole, 'R:OFFICER', 'the choice is kept for the visit'); assert.equal(S.acRole, undefined);
  assert.deepEqual(p.names(), ['OFFICER ONE', 'OFFICER THREE'], 'the two spellings of one role are one role'); assert.deepEqual(p.sns(), ['1', '2']);
  assert.equal(p.shown.textContent, 'inaonyesha / showing 2 / 5'); assert.equal(w.writes.moved, 0);
  p.choose('R:'); assert.deepEqual(p.names(), ['OFFICER FOUR']); assert.deepEqual(p.sns(), ['1']);
  p.choose('R:lost'); assert.deepEqual(p.names(), ['OFFICER FIVE']); assert.equal(p.shown.textContent, 'inaonyesha / showing 1 / 5');
  p.choose('*');
  assert.deepEqual(p.names(), ['OFFICER FOUR', 'OFFICER TWO', 'OFFICER ONE', 'OFFICER THREE', 'OFFICER FIVE'], 'no role first, then A to Z, the lost phone last');
  assert.deepEqual(p.sns(), ['1', '2', '3', '4', '5'], 'the S/N reads 1 to 5 down the list, whatever order the rows arrived in');
  assert.equal(p.shown.textContent, '');
  p.choose('');
  assert.deepEqual(p.names(), IN_ORDER); assert.deepEqual(p.sns(), ['1', '2', '3', '4', '5']); assert.equal(p.shown.textContent, '');
  assert.ok(p.rows.every(r => r.btn.onclick === 'wired by wireForms') && p.body.kids.length === 5 && new Set(p.body.kids).size === 5, 'no row was rebuilt, lost or doubled');
  // the card is drawn again (an account saved, a repaint): the visit's choice comes back, and a role that is gone falls back to every role
  p.choose('R:BIKE');
  const w2 = pageOf(c.ofCard_({ rows: OFFICERS })); c.document = w2.document; c.wireAcRole_();
  assert.equal(w2.cards.ofRole.sel.value, 'R:BIKE'); assert.deepEqual(w2.cards.ofRole.names(), ['OFFICER TWO']);
  const before = { ...w2.writes }; c.wireAcRole_(); c.wireAcRole_(); c.acApply_();
  assert.deepEqual(w2.writes, before, 'run again at every paint, it writes nothing to a card that is already as chosen');
  const w3 = pageOf(c.ofCard_({ rows: OFFICERS.filter(x => x.role !== 'BIKE') })); c.document = w3.document; c.wireAcRole_();
  assert.equal(w3.cards.ofRole.sel.value, ''); assert.equal(w3.cards.ofRole.names().length, 4); assert.deepEqual(w3.cards.ofRole.sns(), ['1', '2', '3', '4']);
});

test('the two cards on one screen keep their own choices: choosing on one leaves the other as it was; a screen with one card wires that card', () => {
  const S = {}, c = sorter(S);
  const w = pageOf(c.acCard_({ rows: CODES }) + c.ofCard_({ rows: OFFICERS }));
  c.document = w.document; c.wireAcRole_();
  const codes = w.cards.acRole, offs = w.cards.ofRole;
  assert.equal(typeof codes.sel.onchange, 'function'); assert.equal(typeof offs.sel.onchange, 'function');
  codes.choose('R:LEGAL');
  assert.deepEqual(codes.names(), ['CODE ONE', 'CODE THREE']); assert.deepEqual(offs.names(), IN_ORDER); assert.equal(offs.shown.textContent, '');
  offs.choose('R:OFFICER');
  assert.deepEqual(codes.names(), ['CODE ONE', 'CODE THREE'], 'the access codes card is as it was'); assert.equal(codes.shown.textContent, 'inaonyesha / showing 2 / 3');
  assert.deepEqual([S.acRole, S.ofRole], ['R:LEGAL', 'R:OFFICER']);
  // both cards drawn again: each takes its own choice
  const w2 = pageOf(c.acCard_({ rows: CODES }) + c.ofCard_({ rows: OFFICERS })); c.document = w2.document; c.wireAcRole_();
  assert.equal(w2.cards.acRole.sel.value, 'R:LEGAL'); assert.equal(w2.cards.ofRole.sel.value, 'R:OFFICER');
  assert.deepEqual(w2.cards.ofRole.names(), ['OFFICER ONE', 'OFFICER THREE']);
  // a screen with only the officers' card (and one with neither) is wired without a fault
  const only = pageOf(c.ofCard_({ rows: OFFICERS })); c.document = only.document; c.wireAcRole_();
  assert.equal(only.cards.ofRole.sel.value, 'R:OFFICER'); assert.equal(only.cards.acRole, undefined);
  c.document = { getElementById: () => null }; c.wireAcRole_(); c.acApply_();
});

test('the User management view draws the card through the one builder inside its fold; every id is drawn once', () => {
  assert.match(admin, /fold_\('officers', 'Akaunti za maafisa \/ Field officer accounts',\s*cu\.count \+ ' akaunti \/ accounts', ofCard_\(cu\)\);/);
  assert.equal((admin.match(/<tbody id="ofBody">/g) || []).length, 1);
  assert.equal((admin.match(/id="newOfficer"/g) || []).length, 1);
  assert.equal((admin.match(/sel: 'ofRole'/g) || []).length, 1); assert.equal((admin.match(/sel: 'acRole'/g) || []).length, 1);
});

test('officerAccounts marks a lost handset, and only a lost one, for a person who holds User management alone; no passcode or device leaves the server', async () => {
  const db = fakeDb({
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], teams: [{ team: 'KONGOWE' }], roles: [], access_codes: [], call_logs: [], audit_log: [],
    call_users: [
      { user_id: 'U1', name: 'OFFICER ONE', team: 'KONGOWE', role: 'OFFICER', phone: '700000001', active: true, device_id: 'DEV1', passcode_hash: 'HASH1', passcode_salt: 'SALT1' },
      { user_id: 'U5', name: 'OFFICER FIVE', team: 'KONGOWE', role: ' simu  imepotea ', phone: '700000005', active: true, device_id: 'DEV5' },
      { user_id: 'U6', name: 'OFFICER SIX', team: 'KONGOWE', role: 'SIMU', phone: '700000006', active: true },
    ],
  });
  const clerk = { code: 'ZQUM52', name: 'A USER MANAGEMENT CLERK', role: 'UM CLERK', teams: null, tabs: ['usermgmt'] };
  const out = await portalApi(db, clerk, 'officerAccounts', {}, NOW);
  const byId = Object.fromEntries(out.rows.map(r => [r.user_id, r]));
  assert.equal(byId.U5.lost, true, 'a role typed by hand is read by the one definition of a lost phone');
  assert.ok(!('lost' in byId.U1) && !('lost' in byId.U6), 'the flag is on a lost account alone');
  const text = JSON.stringify(out);
  for (const secret of ['HASH1', 'SALT1', 'DEV1', 'DEV5', 'passcode_hash', 'passcode_salt', 'device_id']) assert.ok(!text.includes(secret), secret + ' is not in the answer');
});
