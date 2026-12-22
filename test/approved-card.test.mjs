/* THE CARD OF AN APPROVED APPLICATION (handbook Part 287).

     "At loan applications tab, approved apps should be clickable for customer card with guarantor and followup comments allowed so that if the granted user leaves followup there..
      it lives into the expected because we already have both ref and docket no in the approved sheet"   -- the owner, 22 Dec 2026

   The server hands ONE approved application to whoever holds the Loan Applications tab, narrowed to their teams at the database; the page makes only the Approved rows tappable,
   draws the card every defaulter opens (with the loan's facts in the place of the arrears) and keeps the comment under the loan's REF and the customer's docket, so that the
   Expected and Defaulters cards show it. These tests run the real portal door and the real page functions; the real browser is tools/browser-checks/portal-approved-card.mjs.
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';
import { loanRefOf, refFor } from '../api/_lib/docket.js';

process.env.SUPABASE_URL ||= 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const MOD = fs.readFileSync(path.join(ROOT, 'public/mod/apprcard.js'), 'utf8');
const NOW = Date.UTC(2026, 11, 22, 8, 0, 0);

/* Made-up people and numbers. */
const loan = o => Object.assign({ id: 'L1', stage: 'approved', docket_no: '40-77', loan_id: '4077' + '1', track_no: 1, full_name: 'Mteja Wa Mfano', contact: '0700111222',
  guarantor_name: 'Mdhamini Mfano', guarantor_contact: '0700333444', team: 'TEAM UNO', branch: 'B', product: 'Business', requested_amt: 500000, principal_amt: 450000,
  loan_amt: 540000, approved_date: '2026-12-20T09:00:00+00:00', disb_date: null, created_at: '2026-12-19T08:00:00Z', created_by: 'x', upload_date: '2026-12-20' }, o);
const user = o => Object.assign({ name: 'CLERK', code: 'C1', role: 'CREDIT', teams: null, tabs: ['apps'] }, o);
const book = loans => ({ loans, teams: [{ team: 'TEAM UNO' }, { team: 'TEAM DOS' }], followup_status: [], followup_comments: [], complaints: [], settings: [], audit_log: [], access_codes: [] });
const card = (db, u, id = 'L1') => portalApi(db, u, 'appCard', { id }, NOW);

/* Records what every query asked of a table, without changing it. */
function spy(db) {
  const seen = [];
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    const rec = { name, calls: [] };
    seen.push(rec);
    const px = new Proxy(q, { get(t, p) { const v = t[p]; if (typeof v !== 'function') return v; return (...a) => { rec.calls.push([p, ...a]); const r = v.apply(t, a); return r === t ? px : r; }; } });
    return px;
  };
  return seen;
}

test('one REF for a loan, one definition: the LOAN ID, else the docket digits and the track, else nothing', () => {
  assert.equal(loanRefOf({ loan_id: ' 40771 ', docket_no: '40-77', track_no: 2 }), '40771', 'the LOAN ID wins, trimmed');
  assert.equal(loanRefOf({ loan_id: '', docket_no: '40-77', track_no: 2 }), refFor('40-77', 2));
  assert.equal(loanRefOf({ loan_id: '', docket_no: '40-77', track_no: 2 }), '40772');
  for (const none of [{}, { docket_no: '40-77' }, { track_no: 2 }, null, undefined]) assert.equal(loanRefOf(none), '', JSON.stringify(none));
});

test('an approved application hands over its card: exactly the fields the card draws, and the REF of the approved sheet', async () => {
  const r = await card(fakeDb(book([loan()])), user());
  assert.deepEqual(r, { appr: true, ref: '40771', docket_no: '40-77', full_name: 'Mteja Wa Mfano', contact: '0700111222', team: 'TEAM UNO', guarantor_name: 'Mdhamini Mfano',
    guarantor_contact: '0700333444', product: 'Business', principal_amt: 450000, loan_amt: 540000, approved_date: '2026-12-20' });
});

test('with no LOAN ID on the row the REF is the docket and the track, as the phone\'s search makes it', async () => {
  const r = await card(fakeDb(book([loan({ loan_id: '', docket_no: '40-77', track_no: 3 })])), user());
  assert.equal(r.ref, '40773');
});

test('nothing but an approved application opens a card, and a loan with no REF says so', async () => {
  for (const stage of ['unassigned', 'assigned', 'unassessed', 'assessed', 'pending_approval', 'disbursed', 'funded', 'rejected', 'closed']) {
    await assert.rejects(() => card(fakeDb(book([loan({ stage })])), user()), /Only an approved application/, stage);
  }
  await assert.rejects(() => card(fakeDb(book([loan({ loan_id: '', docket_no: '40-77', track_no: null })])), user()), /no REF/);
  await assert.rejects(() => card(fakeDb(book([loan()])), user(), ''), /Choose an application/);
  await assert.rejects(() => portalApi(fakeDb(book([loan()])), user(), 'appCard', {}, NOW), /Choose an application/);
});

test('a viewer of one team: their own loan is given, another team\'s and a loan that is not there are refused in the same words', async () => {
  const db = fakeDb(book([loan(), loan({ id: 'L2', team: 'TEAM DOS' })]));
  const mine = user({ teams: ['TEAM UNO'] });
  assert.equal((await card(db, mine, 'L1')).team, 'TEAM UNO');
  const other = await card(db, mine, 'L2').then(() => null, e => e);
  const missing = await card(db, mine, 'L9').then(() => null, e => e);
  assert.ok(other && missing);
  assert.equal(other.message, missing.message);
  assert.match(missing.message, /not found/);
  assert.equal((await card(db, mine, 'L1')).ref, '40771', 'the refusals changed nothing');
});

test('the teams narrow it at the database, one row is read, by its key, and the deck tables are not asked', async () => {
  const db = fakeDb(book([loan(), loan({ id: 'L2', team: 'TEAM DOS' })]));
  const seen = spy(db);
  await card(db, user({ teams: ['TEAM UNO'] }));
  const reads = seen.filter(s => s.name === 'loans');
  assert.equal(reads.length, 1, 'one read of the loans book');
  const calls = reads[0].calls;
  assert.deepEqual(calls.find(c => c[0] === 'eq'), ['eq', 'id', 'L1']);
  const teamFilter = calls.find(c => c[0] === 'in');
  assert.ok(teamFilter && teamFilter[1] === 'team' && teamFilter[2].includes('TEAM UNO') && !teamFilter[2].includes('TEAM DOS'), 'the viewer\'s teams are in the query: ' + JSON.stringify(teamFilter));
  assert.equal(seen.filter(s => /snapshot|followup_status|deck/.test(s.name)).length, 0);
});

test('the door: the Loan Applications tab opens it, without the tab it is refused, and a view-only code may read it', async () => {
  const db = fakeDb(book([loan()]));
  await assert.rejects(() => card(db, user({ tabs: ['followup', 'expected'] })), /not open to your role/);
  assert.equal((await card(db, user({ role: 'AUDITOR' }))).ref, '40771');
});

test('a comment left on the card is on the Expected and Defaulters card of the same loan, and on the next loan of that customer', async () => {
  const db = fakeDb(book([loan()]));
  const u = user({ tabs: ['apps', 'followup', 'expected'] });
  const c = await card(db, u);
  await portalApi(db, u, 'addComment', { ref: c.ref, team: c.team, fullName: c.full_name, docketNo: c.docket_no, fuStatus: 'Ametoa Ahadi', promiseDate: '2026-12-30', promiseAmt: 25000,
    comment: 'atakuja ijumaa', newNumber: null }, NOW);
  const rows = db._dump('followup_comments');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ref, '40771');
  assert.equal(rows[0].docket_no, '40-77');
  assert.equal(rows[0].docket_key, '4077', 'the customer\'s docket, so the next loan finds it');
  assert.equal(rows[0].team, 'TEAM UNO');
  assert.equal(rows[0].created_by, 'CLERK');
  const same = await portalApi(db, u, 'comments', { ref: '40771' }, NOW);
  assert.deepEqual(same.rows.map(x => x.comment), ['atakuja ijumaa']);
  const later = await portalApi(db, u, 'comments', { ref: refFor('40-77', 2) }, NOW);
  assert.deepEqual(later.rows.map(x => x.comment), ['atakuja ijumaa'], 'the next loan\'s card');
  // the blank row the comment needs in the register is not a defaulter: the followup list does not show it
  const stub = db._dump('followup_status')[0];
  assert.equal(stub.ref, '40771');
  assert.equal(stub.status == null && stub.arrears == null, true);
  assert.equal(stub.fu_status, 'Ametoa Ahadi', 'and the chip the Expected list shows');
  const list = await portalApi(db, u, 'followup', {}, NOW);
  assert.equal((list.rows || []).filter(x => x.ref === '40771').length, 0);
});

/* ------------------------------------------------------------------------------------- the page's own code */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const money = n => Number(n || 0).toLocaleString('en-US');
const modFns = () => new Function('esc', 'money', 'srv', 'toast', 'openFollowup', 'S', MOD + '\nreturn { apprOpen_, apprFacts_ };');

test('the facts of an application: what the loan is, never the arrears, a guarantor\'s name kept when there is no number, and markup drawn as text', () => {
  const F = modFns()(esc, money, null, null, null, {}).apprFacts_;
  const full = F({ docket_no: '40-77', product: 'Business', principal_amt: 450000, loan_amt: 540000, approved_date: '2026-12-20', guarantor_name: 'G', guarantor_contact: '0700' });
  for (const want of ['Docket', '40-77', 'Product', 'Business', 'Principal', 'TZS 450,000', 'Loan', 'TZS 540,000', 'Approved', '2026-12-20']) assert.ok(full.includes(want), want);
  assert.ok(!/Arrears|Guarantor/.test(full), 'a guarantor with a number has the card\'s own row');
  assert.ok(F({ docket_no: '1', guarantor_name: 'Bi Mfano' }).includes('Bi Mfano'));
  const bare = F({});
  assert.ok(bare.includes('Docket') && bare.includes('—') && !/Product|Principal|Loan|Approved/.test(bare));
  const nasty = F({ docket_no: '<b>1</b>', product: '"><img src=x>', approved_date: '<i>', guarantor_name: '<script>' });
  assert.ok(!/<b>1|<img|<i>|<script/.test(nasty), nasty);
});

test('a tap asks for that one application and opens the card; a late answer after another tap or another screen opens nothing, a refusal is said', async () => {
  const asked = [], opened = [], said = [];
  const S = { view: 'apps' };
  let gate = null;
  const srv = (fn, args) => { asked.push([fn, args]); return new Promise((ok, no) => { gate = { ok, no }; }); };
  const M = modFns()(esc, money, srv, (m, bad) => said.push([m, bad]), c => opened.push(c), S);
  M.apprOpen_({ id: 'L1', full_name: 'A' });
  assert.deepEqual(asked[0], ['appCard', { id: 'L1' }]);
  gate.ok({ ref: '1' }); await new Promise(r => setImmediate(r));
  assert.deepEqual(opened, [{ ref: '1' }]);
  M.apprOpen_({ id: 'L2' }); const first = gate;
  M.apprOpen_({ id: 'L3' }); const second = gate;
  first.ok({ ref: '2' }); await new Promise(r => setImmediate(r));
  assert.equal(opened.length, 1, 'the earlier tap\'s answer is dropped');
  second.ok({ ref: '3' }); await new Promise(r => setImmediate(r));
  assert.deepEqual(opened[1], { ref: '3' });
  M.apprOpen_({ id: 'L4' }); S.view = 'dashboard'; gate.ok({ ref: '4' }); await new Promise(r => setImmediate(r));
  assert.equal(opened.length, 2, 'the person has gone to another screen');
  S.view = 'apps';
  M.apprOpen_({ id: 'L5' }); gate.no(new Error('Maombi haya hayapatikani.')); await new Promise(r => setImmediate(r));
  assert.deepEqual(said, [['Maombi haya hayapatikani.', true]]);
});

/* The card itself, run out of the page: drawer(), srv(), the module loader and the few helpers are stand-ins that record what was asked of them. */
function runCard(row, opts = {}) {
  const at = APP.indexOf('function openFollowup(r){');
  const end = APP.indexOf('\n/* THE NUMBER BOX PUTS THE COMPLAINT', at);
  assert.ok(at > 0 && end > at, 'openFollowup was not found');
  const log = { html: '', srv: [], mods: [], toasts: [] };
  const els = {};
  const node = id => (els[id] ||= { id, value: '', innerHTML: '', textContent: '', disabled: false, classList: { toggle() {}, add() {}, remove() {} } });
  const $ = sel => { const id = sel.replace('#', ''); return log.html.includes('id="' + id + '"') ? node(id) : null; };
  const document_ = { getElementById: id => (log.html.includes('id="' + id + '"') ? node(id) : null) };
  const srv = (fn, args) => { log.srv.push([fn, args]); return new Promise(() => {}); };
  const modLoad_ = name => { log.mods.push(name); return new Promise(() => {}); };
  const facts = modFns()(esc, money, null, null, null, {}).apprFacts_;
  const fn = new Function('drawer', 'esc', 'money', 'dnMark_', 'x18Mark_', 'telHref_', 'paySmsRow_', 'apprFacts_', 'FU_STATUSES', 'FU_NEED_DATE', 'FU_NEED_NUMBER', 'srv', 'modLoad_',
    'smsCan_', 'allowed', 'window', 'document', '$', 'chipFor', 'toast', 'closeDrawer', 'render', 'impFuBox_',
    APP.slice(at, end) + '\nreturn openFollowup;')(
    html => { log.html = html; }, esc, money, () => '', () => '', v => v, () => '<div id="pay"></div>', facts, ['Ametoa Ahadi'], [], [], srv, modLoad_,
    () => false, () => !!opts.writeoff, {}, document_, $, () => 'mut', m => log.toasts.push(m), () => {}, () => {}, () => {});
  fn(row);
  return { log, save: () => { const b = node('fuSave'); node('fuComment').value = 'x'; node('fuStatus').value = ''; node('fuDate').value = ''; node('fuAmt').value = ''; node('fuNo').value = ''; b.onclick(); } };
}
const APPR = { appr: true, ref: '40771', docket_no: '40-77', full_name: 'Mteja Wa Mfano', team: 'TEAM UNO', contact: '0700111222', guarantor_name: 'Mdhamini', guarantor_contact: '0700333444',
  product: 'Business', principal_amt: 450000, loan_amt: 540000, approved_date: '2026-12-20' };

test('the card of an application: the loan\'s facts, the numbers and the guarantor, the history and the follow-up form; no arrears, no demand message, no old-customer boxes', () => {
  const { log, save } = runCard(APPR, { writeoff: true });
  for (const want of ['REF 40771', 'Docket', '40-77', 'Product', 'TZS 450,000', 'Contact', '0700111222', 'Guarantor', 'Mdhamini', 'Historia / History', 'id="fuComment"', 'id="fuSave"']) {
    assert.ok(log.html.includes(want), want);
  }
  assert.ok(!/Arrears|Demand message|id="dmWa"|id="dmSms"/.test(log.html));
  assert.ok(!log.mods.includes('extra') && !log.mods.includes('writeoff'), 'no old-customer module for an application: ' + log.mods);
  assert.ok(!log.srv.some(x => x[0] === 'demandMessage'), 'no demand message is composed');
  assert.ok(log.srv.some(x => x[0] === 'comments' && x[1].ref === '40771'), 'its history is read');
  save();
  const sent = log.srv.find(x => x[0] === 'addComment')[1];
  assert.equal(sent.ref, '40771');
  assert.equal(sent.docketNo, '40-77');
  assert.equal(sent.team, 'TEAM UNO');
  assert.equal(sent.fullName, 'Mteja Wa Mfano');
});

test('every other card is as it was: arrears, the demand message, the old-customer modules, and no docket is sent with its comment', () => {
  // the row carries a docket of its own, as some lists' rows do: an ordinary card must still send none
  const { log, save } = runCard({ ref: '555', full_name: 'Deni', team: 'TEAM UNO', arrears: 30000, docket_no: '99-99' }, { writeoff: true });
  for (const want of ['Arrears', 'TZS 30,000', 'Demand message', 'id="dmWa"', 'id="dmSms"']) assert.ok(log.html.includes(want), want);
  assert.ok(!/Docket|Principal|Product/.test(log.html));
  assert.ok(log.mods.includes('extra') && log.mods.includes('writeoff'));
  assert.ok(log.srv.some(x => x[0] === 'demandMessage'));
  save();
  assert.strictEqual(log.srv.find(x => x[0] === 'addComment')[1].docketNo, null);
});

/* What the helper tells and to whom: the card and the ready answer are for the Loan Applications screen, which is in the portal. */
test('the helper says it to the people who hold Loan Applications and to nobody else, the phone included', async () => {
  const { pickCards } = await import('../api/_lib/claudian-cards.js');
  const { faqMatch } = await import('../api/_lib/claudian-match.js');
  const q = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/claudian-cards-questions.json'), 'utf8')).own['reports-approved-app-card'];
  const a = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/claudian-faq-questions.json'), 'utf8')).entries['approved-app-card'].direct;
  assert.ok(q.length >= 12 && a.length >= 12);
  const who = (source, tabs, leader = false, allTabs = false) => ({ source, allTabs, tabs, leader });
  const holders = [who('portal', [], false, true), who('portal', ['apps'])];
  const others = [who('portal', ['followup', 'expected', 'legal', 'dashboard']), who('call', [], true), who('call', [], false)];
  const carded = (s, question) => pickCards(s, question).some(c => c.id === 'reports-approved-app-card');
  const answered = (s, question) => { const r = faqMatch(s, question); return [r.best, ...r.near].some(x => x && x.id === 'approved-app-card'); };
  for (const s of holders) {
    for (const question of [q[1], q[0]]) assert.ok(carded(s, question), 'the card reaches ' + s.tabs + ' for ' + question);
    for (const question of a) assert.equal((faqMatch(s, question).best || {}).id, 'approved-app-card', question);
  }
  for (const s of others) {
    for (const question of q) assert.ok(!carded(s, question), 'no card for ' + JSON.stringify(s) + ': ' + question);
    for (const question of a) assert.ok(!answered(s, question), 'no ready answer for ' + JSON.stringify(s) + ': ' + question);
  }
});

test('only an Approved row is tappable, on the applications screen, and a sort keeps it so', () => {
  assert.match(APP, /return '<tr'\+\(onRow && !\(onRow\.can && !onRow\.can\(r\)\)\?' data-i="'\+i\+'" style="cursor:pointer"':''\)\+'>'/);
  const view = APP.slice(APP.indexOf("VIEWS.apps = function("), APP.indexOf('VIEWS.expected = function('));
  assert.match(view, /ONROW = function\(o\)\{ modLoad_\('apprcard'\)\.then\(function\(\)\{ apprOpen_\(o\); \}/);
  assert.match(view, /ONROW\.can = function\(o\)\{ return o\.stage === 'approved'; \};/);
  assert.match(view, /tap an Approved row for its card/);
  assert.match(APP, /var READ_FNS = \{ appCard:1,/, 'the card is a read: it must not empty the remembered screens');
});
