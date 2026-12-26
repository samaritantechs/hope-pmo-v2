/* THE SALARY-ADVANCE AMOUNTS, MANAGED ON THE ADVANCE REPORT (handbook Part 204). The owner, 8 Dec 2026:
     "i want to manage salary advance ranges at advance report tab where i can adjust and remover the 200,000 or add more to the list"

   The list is the ADVANCE_AMOUNTS setting: what the request screen offers and what a request must be for. Held here: one rule for a list
   (api/_lib/adv-amounts.js) read the same everywhere; the report and the request screen show the same list; only Finance (the advfinal tab)
   and an admin save it, a view-only code is refused, and a phone person is refused; the save is written to the record with its list; a
   refusal writes nothing; a removed amount cannot be asked for after the save, even from a server whose memo still holds the old list;
   requests already filed keep their amounts; and the report reads the same settings the way it always did (no extra read).
   SINCE PART 206 THE AMOUNTS ARE SET FOR EACH ROLE (test/advance-amounts-roles.test.mjs): the list this file calls "the list" is the GENERAL list, which a role
   with no list of its own uses, so everything here still holds for a book where no role has its own list. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const A = await import('../api/_lib/adv-amounts.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED, subjectOf } = await import('../api/_lib/audit.js');
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const NOW = Date.parse('2026-11-25T09:00:00Z');            // a Wednesday in November: this month is November
const DAR = 'DAR EAST';
const SID = 'AAA/001/2026';
const STANDARD = [50000, 100000, 150000, 200000];

const book = (settings = []) => ({
  settings,
  teams: [{ team: 'KONGOWE', zone: DAR, team_code: 'KON 123' }],
  staff_registry: [{ id: SID, name: 'ASHA ALI', role: 'Field Officer', zone: DAR, status: 'Active', bank: 'CRDB', account: '0150123456789' }],
  // the officer's own code carries its Staff ID, as real ones do: the server recognises who is asking by it (handbook Part 332: nobody picks their own name any more)
  access_codes: [{ code: 'FO1', name: 'THE OFFICER CODE', role: 'FIELD OFFICER', teams: ['KONGOWE'], staff_id: SID }],
  advance_requests: [], leave_requests: [], audit_log: [],
});
const FIN = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['advrep', 'advfinal'] };
// an admin holds the settings tab (isAdminUser reads it), the reports and every finance tab, as ADMIN_TABS gives
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'advrep', 'advfinal'], allTabs: true };
const REPORT_ONLY = { code: 'RP', name: 'THE REPORT READER', role: 'MANAGEMENT', teams: null, tabs: ['advrep'] };
const VIEW = { code: 'VW', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['advrep', 'advfinal'], readOnly: true };
const GMO = { code: 'GD', name: 'GMO D', role: 'GMO', teams: ['KONGOWE'], tabs: ['advreq', 'advappr'] };
const FO = { code: 'FO1', name: 'ASHA ALI', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['advreq'] };
const PHONE = { code: 'PH', name: 'PHONE PERSON', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: [] };

test('ONE RULE FOR A LIST: plain digits and comma thousands both read; a value outside the limits is not an amount; the standard list stands in for a row with none', () => {
  assert.deepEqual(A.advAmountsParse('50000, 100000, 150000, 200000'), STANDARD);
  assert.deepEqual(A.advAmountsParse('50,000, 100,000; 1,000,000'), [50000, 100000, 1000000]);
  assert.deepEqual(A.advAmountsParse('100000, 50000, 100000'), [50000, 100000], 'sorted, and a repeat is one amount');
  assert.deepEqual(A.advAmountsParse('-5000, 0, abc, 60000.9'), [60000], 'a negative and a zero go, and a decimal is cut to its whole part');
  assert.deepEqual(A.advAmountsValid('50,000,100,000'), [], 'two amounts typed with no space read as one number, outside the limits: none');
  assert.deepEqual(A.advAmountsFrom(''), STANDARD, 'no row: the standard list');
  assert.deepEqual(A.advAmountsFrom('abc'), STANDARD, 'a row that holds no amount reads as the standard list');
  assert.deepEqual(A.advAmountsFrom('60000, 90000'), [60000, 90000]);
  assert.equal(A.advAmountsSource(''), 'default');
  assert.equal(A.advAmountsSource('abc'), 'invalid');
  assert.equal(A.advAmountsSource('60000'), 'saved');
  assert.equal(A.advAmountShow(200000), '200,000');
  assert.equal(A.advAmountShow(1000000), '1,000,000');
  assert.equal(A.advAmountsShow([50000, 100000]), '50,000, 100,000');
  assert.equal(A.advAmountsText([50000, 100000, 250000]), '50000, 100000, 250000', 'written plain, comma and space between');
});

test('THE SAVE CHECK: whole amounts from 1,000 to 10,000,000, no repeats, one to twelve of them; a refusal says why in both languages', () => {
  assert.deepEqual(A.advAmountsCheck(['200000', '50,000', 100000]), { list: [50000, 100000, 200000] });
  const refused = [
    [[], /angalau kiasi kimoja/], [['999'], /nje ya 1000 hadi 10000000/], [['10000001'], /nje ya 1000 hadi 10000000/],
    [['1000000000000'], /si nambari nzima/], [['200000', '200000'], /kimejirudia/], [[1.5], /si nambari nzima/],
    [[NaN], /si nambari nzima/], [['abc'], /si nambari nzima/], [Array.from({ length: 13 }, (_, i) => String(1000 + i * 1000)), /Viwango visizidi 12/],
    ['200000', /Orodha ya viwango inahitajika/], [undefined, /Orodha ya viwango inahitajika/],
  ];
  for (const [raw, words] of refused) {
    const c = A.advAmountsCheck(raw);
    assert.ok(c.why && words.test(c.why), JSON.stringify(raw) + ' refused with the words: ' + c.why);
    assert.equal(c.list, undefined, JSON.stringify(raw) + ' gives no list');
  }
});

test('THE AMOUNTS ON OFFER: the report and the request screen read one list; the card says where the list comes from; only Finance and an admin may change it', async () => {
  const rep = await portalApi(fakeDb(book()), FIN, 'advReport', {}, NOW);
  assert.deepEqual(rep.amounts, STANDARD);
  assert.equal(rep.amountsSource, 'default');
  assert.equal(rep.canAmounts, true, 'the advfinal holder may change them');
  assert.deepEqual(rep.amountsRule, { min: 1000, max: 10000000, count: 12 }, 'the limits come from the rule, once');
  assert.equal((await portalApi(fakeDb(book()), ADMIN, 'advReport', {}, NOW)).canAmounts, true, 'an admin may change them');
  assert.deepEqual((await portalApi(fakeDb(book()), FO, 'advRequestPage', {}, NOW)).amounts, STANDARD);
  // a holder of the report reads the list and cannot change it
  const ro = await portalApi(fakeDb(book()), REPORT_ONLY, 'advReport', {}, NOW);
  assert.equal(ro.canAmounts, false);
  assert.deepEqual(ro.amounts, STANDARD);
  // a view-only code that holds the tabs reads it and cannot change it
  assert.equal((await portalApi(fakeDb(book()), VIEW, 'advReport', {}, NOW)).canAmounts, false, 'a view-only code never may');
  // a saved list is what both screens show
  const saved = fakeDb(book([{ key: 'ADVANCE_AMOUNTS', value: '60000, 90000' }]));
  const s = await portalApi(saved, FIN, 'advReport', {}, NOW);
  assert.deepEqual(s.amounts, [60000, 90000]);
  assert.equal(s.amountsSource, 'saved');
  assert.deepEqual((await portalApi(saved, FO, 'advRequestPage', {}, NOW)).amounts, [60000, 90000]);
  // a row with no amount in it: the standard list, and the report says so
  const bad = await portalApi(fakeDb(book([{ key: 'ADVANCE_AMOUNTS', value: 'soon' }])), FIN, 'advReport', {}, NOW);
  assert.deepEqual(bad.amounts, STANDARD);
  assert.equal(bad.amountsSource, 'invalid');
  // the lean answer the helper reads carries no list (it is not a figure of anybody)
  assert.equal('amounts' in (await portalApi(fakeDb(book()), FIN, 'advReport', { lean: true }, NOW)), false);
});

test('SAVING: Finance and an admin write the list; a view-only code, a report holder, a manager and a phone person are refused; the record shows the list', async () => {
  const db = fakeDb(book());
  for (const who of [GMO, REPORT_ONLY, PHONE]) {
    await assert.rejects(() => portalApi(db, who, 'advAmountsSave', { amounts: ['250000'] }, NOW), e => e.status === 403, who.name + ' is refused');
  }
  await assert.rejects(() => portalApi(db, VIEW, 'advAmountsSave', { amounts: ['250000'] }, NOW), e => e.status === 403 && /view-only/.test(e.message), 'a view-only code is refused by the read-only wall');
  assert.deepEqual(db._dump('settings'), [], 'and nothing was written by any of them');
  // the save: whole amounts, one with a comma thousands mark
  const out = await portalApi(db, FIN, 'advAmountsSave', { amounts: ['250000', '100,000', '50000'] }, NOW);
  assert.deepEqual(out, { role: null, amounts: [50000, 100000, 250000], own: false, saved: true }, 'no role named: the general list (Part 206)');
  assert.equal(db._dump('settings').find(r => r.key === 'ADVANCE_AMOUNTS').value, '50000, 100000, 250000', 'written plain');
  await new Promise(r => setImmediate(r));
  const rec = db._dump('audit_log').find(a => a.action === 'advAmountsSave');
  assert.ok(rec && rec.ok === true && /amounts=50000,100000,250000/.test(rec.subject || ''), 'the record names the list: ' + JSON.stringify(rec));
  // an admin may save too
  assert.deepEqual((await portalApi(db, ADMIN, 'advAmountsSave', { amounts: ['60000'] }, NOW)).amounts, [60000]);
});

test('A REFUSED SAVE WRITES NOTHING: every refusal leaves the list the database held', async () => {
  const db = fakeDb(book([{ key: 'ADVANCE_AMOUNTS', value: '50000, 100000' }]));
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { amounts: [] }, NOW), e => e.status === 400 && /angalau/.test(e.message));
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { amounts: ['999'] }, NOW), e => e.status === 400);
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', {}, NOW), e => e.status === 400);
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { amounts: ['50000', '50000'] }, NOW), e => e.status === 400 && /kimejirudia/.test(e.message));
  assert.equal(db._dump('settings').find(r => r.key === 'ADVANCE_AMOUNTS').value, '50000, 100000', 'the list is what it was');
});

test('A REMOVED AMOUNT CANNOT BE ASKED FOR AFTER THE SAVE, AND AN ADDED ONE CAN: the request is checked against the database, not a memo', async () => {
  const db = fakeDb(book());
  await portalApi(db, FIN, 'advAmountsSave', { amounts: ['100000', '250000'] }, NOW);     // 50,000 and 150,000 removed, 250,000 added
  await assert.rejects(() => portalApi(db, FO, 'advRequest', { staffId: SID, amount: 150000 }, NOW),
    e => e.status === 400 && /Chagua kiasi kutoka kwenye orodha: 100000, 250000/.test(e.message), 'a removed amount is refused');
  const made = await portalApi(db, FO, 'advRequest', { staffId: SID, amount: 250000 }, NOW);
  assert.equal(made.amount, 250000, 'an added amount is accepted');
  // ANOTHER SERVER: its memo still holds the old list when the setting changes under it (no write of its own dropped the memo)
  const other = fakeDb(book([{ key: 'ADVANCE_AMOUNTS', value: '50000, 100000, 150000, 200000' }]));
  await portalApi(other, FO, 'advRequestPage', {}, NOW);                                  // warms that server's memo with the old list
  other._dump('settings').find(r => r.key === 'ADVANCE_AMOUNTS').value = '100000, 250000';   // the save reached the database, not this memo
  await assert.rejects(() => portalApi(other, FO, 'advRequest', { staffId: SID, amount: 150000 }, NOW),
    e => e.status === 400, 'the request reads the list fresh: the removed amount is refused even from a server with a warm memo');
});

test('REQUESTS ALREADY FILED KEEP THEIR AMOUNTS when the list changes, and the report still shows them', async () => {
  const db = fakeDb(book());
  const filed = await portalApi(db, FO, 'advRequest', { staffId: SID, amount: 150000 }, NOW);
  await portalApi(db, FIN, 'advAmountsSave', { amounts: ['100000', '250000'] }, NOW);      // 150,000 is no longer offered
  const row = db._dump('advance_requests').find(r => r.id === filed.id);
  assert.equal(Number(row.amount), 150000, 'the filed request keeps its amount');
  const rep = await portalApi(db, FIN, 'advReport', { approval: 'ALL' }, NOW);
  assert.ok(rep.rows.some(r => Number(r.amount) === 150000), 'and the report still shows it');
});

test('THE READ COST: the report reads the settings in the one read it always made; the request reads the month and the amounts fresh in ONE read (they were two)', async () => {
  const count = db => { const n = { settings: 0 }; const from = db.from.bind(db); db.from = t => { if (t === 'settings') n.settings++; return from(t); }; return n; };
  const repDb = fakeDb(book());
  const c1 = count(repDb);
  await portalApi(repDb, FIN, 'advReport', {}, NOW);
  assert.equal(c1.settings, 1, 'the amounts are read in the same settings read as the month: no extra read on the report');
  const reqDb = fakeDb(book());
  const c2 = count(reqDb);
  await portalApi(reqDb, FO, 'advRequest', { staffId: SID, amount: 50000 }, NOW);
  // Part 206: the amounts are two settings now (the general list and the roles' own lists); with the month that is three rows, read fresh in ONE query (settingsFresh_)
  assert.equal(c2.settings, 1, 'the request reads the month and the two amounts settings fresh in one query: one read where there were two');
});

test('THE DOOR AND THE RECORD: the save is a function the portal dispatches, is audited, and is gated to the advfinal tab', () => {
  assert.ok(PORTAL_FUNCTIONS.includes('advAmountsSave'), 'the portal knows the function');
  assert.ok(AUDITED.has('advAmountsSave'), 'a write: on the record, and refused to a view-only code');
  const core = fs.readFileSync(fileURLToPath(new URL('../api/_lib/portal-core.js', import.meta.url)), 'utf8');
  // since Part 206, addendum 1 the door names Settings too: "an admin" is whoever holds Settings (requireAdmin), which is what the report's canAmounts already said
  assert.ok(/advAmountsSave: \['advfinal', 'settings'\]/.test(core), 'the tab map gates the save to the advfinal tab or Settings (the ADMIN role passes every tab)');
  assert.equal(subjectOf({ amounts: [50000, 100000] }), 'amounts=50000,100000');
  assert.equal(subjectOf({ amounts: ['Jina Lake'] }), null, 'free text is never written into the record');
  assert.equal(subjectOf({ amounts: [] }), null);
  assert.equal(subjectOf({ key: 'ADVANCE_AMOUNTS', amounts: [60000] }), 'key=ADVANCE_AMOUNTS amounts=60000', 'the other kept fields are as they were');
  // the record shows the list as it reads: comma thousands taken off, sorted, whatever order the screen sent
  assert.equal(subjectOf({ amounts: ['250000', '100,000', '50000'] }), 'amounts=50000,100000,250000');
  // a bare comma, or any value that is not digits, leaves the whole list out of the record (never "amounts=0")
  assert.equal(subjectOf({ amounts: [','] }), null, 'a bare comma is not an amount');
  assert.equal(subjectOf({ amounts: ['250000', ',', '50000'] }), null, 'one bad value leaves the whole list out');
  assert.equal(subjectOf({ amounts: [NaN, 50000] }), null, 'a number that is not finite is not written');
});

test('THE CARD IS WIRED ON EVERY PAINT: the save goes to the server, the draft is drawn again after a repaint, a reader sees text and no boxes', () => {
  const adv = fs.readFileSync(fileURLToPath(new URL('../public/mod/advance.js', import.meta.url)), 'utf8');
  const app = fs.readFileSync(fileURLToPath(new URL('../public/app.html', import.meta.url)), 'utf8');
  // the report's screen ends with the card, so every paint of the report draws it
  assert.ok(/VIEWS\.advrep = function[\s\S]*?\+ advAmtCard_\(\);/.test(adv), 'the report screen draws the card at the end of its head');
  // a table search or a sort repaints the screen from the head: the card is drawn again from the draft, with its handlers
  assert.ok(/if \(ac\) \{ ac\.innerHTML = advAmtBody_\(\); ac\.onclick = advAmtClick_; ac\.oninput = advAmtInput_; ac\.onchange = advAmtChange_; \}/.test(adv),
    'wireAdvDesk draws the card again from the draft after every paint, and wires its clicks, its typing and its role box');
  assert.ok(/window\.wireAdvDesk/.test(app), 'the desk\'s wiring runs after every paint (wireBar calls it)');
  // the save: whole digits, commas taken off, one call, and the draft is kept on a refusal
  assert.ok(/var args = \{ role: role, amounts: nums \};/.test(adv) && /srv\('advAmountsSave', args\)/.test(adv), 'the save sends the chosen role (none = the general list) and the list to advAmountsSave');
  assert.ok(/var nums = a\.list\.map\(function\(v\)\{ return String\(v\)\.replace\(\/,\/g, ''\)\.trim\(\); \}\);/.test(adv), 'the commas are taken off before the list is sent');
  // (Part 206, addendum 1: the card is locked while the save is on its way, by its state and not by one button's attribute; a refusal gives the card back with the draft)
  assert.ok(/\.catch\(function\(e\)\{ advAmtFailed_\('Haikuhifadhiwa \/ NOT saved: ', e\); \}\)/.test(adv)
    && /function advAmtFailed_\(words, e\)\{\s*var a = S\.advAmt; if \(a\) \{ a\.busy = false; advAmtRedraw_\(\); \}\s*toast\(words \+ String\(\(e && e\.message\) \|\| e\), true\);/.test(adv),
    'a refused save gives the card back and says why, in both languages');
  // a reader (no permission to change it) gets the list as text and no boxes or Save
  assert.ok(/Only Finance or an admin changes these amounts/.test(adv), 'the reader is told who changes the list');
  assert.ok(/if \(!can\) \{\s*\/\/ A READER[^\n]*\n[\s\S]*?return head \+/.test(adv), 'a reader is drawn read-only, from the server\'s own flag');
  // the page keeps the draft across a fresh report and a repaint, and clears it only on a save or an Undo
  assert.ok(/function advAmtFromReport_\(d, prev\)\{[\s\S]*?var same = !!prev && \(prev\.role \|\| ''\) === role;\s*var keep = same && !!prev\.dirty;/.test(adv), 'a fresh report keeps an unsaved draft of the role that is still chosen');
});
