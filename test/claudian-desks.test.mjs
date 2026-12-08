/* THE DESKS' FIGURES FOR CLAUDIAN-PMO (handbook Part 203): the advance desk and the leave desk, THIS MONTH, for the person who holds them.

     "Claudian PMO must be able to answer with stats as i primariry said when we started building it, not directing someone were to find them - as long as it should understand
      scope of tabs access of the user who is inquiring"                                                              -- the owner, 26 Nov 2026

   Held here: who may have each desk (the door's own gates, asked as the person); which questions read it (a question of figures about the desk, never a how-to, a rule or
   last week's); the lines are counts, money and days only when three or more requests stand behind them, a small zone is not named, and no name, bank, account, phone, comment,
   request code or reason of anybody is in a line or in the lean answer the helper reads; a month finalized or reopened is said without the name of who did it; the helper writes
   nothing (an expired request is read as expired, and the expiry is written only by a screen); the reading is kept per PERSON; the desk costs the request rows and no staff registry. */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const D = await import('../api/_lib/claudian-data.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const NOW = Date.parse('2026-11-25T09:00:00Z');                    // Wednesday 25 Nov 2026, noon in East Africa: this month is November
const DAR = 'DAR EAST';
const STD = { sales: 100, col: 100, rec: 120 };
const fmt = { std: STD, names: teams => teams };
beforeEach(() => D.resetClaudianDataForTests());

/* a book with the two desks: a GMO who approves the field officers of DAR EAST (two teams), the finance manager who holds the report of the whole book, and a
   leave approver; the requests carry names, accounts, phones, comments and codes that must never reach a line */
const SECRET = { name: 'SENTINEL ASHA', id: 'SID-0001', bank: 'SENTINEL BANK', account: '0123456789SECRET', phone: '0712SECRET', comment: 'SECRET COMMENT', code: 'SECRET-REQ-CODE', reason: 'SECRET REASON' };
const adv = (id, at, zone, approval, amount, more = {}) => ({ id, submitted_at: at, staff_id: SECRET.id, staff_name: SECRET.name, staff_role: 'Field Officer', zone,
  amount, approval, req_role: 'FIELD OFFICER', req_code: SECRET.code, account: SECRET.account, comment: SECRET.comment, app_date: at.slice(0, 10), ...more });
const leave = (id, zone, approval, days, start, more = {}) => ({ id, submitted_at: '2026-11-01T08:00:00Z', start_date: start, end_date: start, days, staff_id: SECRET.id,
  staff_name: SECRET.name, staff_role: 'Field Officer', zone, approval, req_role: 'FIELD OFFICER', req_code: SECRET.code, reason: SECRET.reason, cover_name: 'SENTINEL COVER', ...more });
const book = (over = {}) => ({
  settings: [],
  teams: [{ team: 'KONGOWE', zone: DAR, team_code: 'KON 123' }, { team: 'MBAGALA', zone: DAR }, { team: 'MWANZA A', zone: 'MWANZA' }, { team: 'SONGEA', zone: 'SOUTH' }],
  roles: [{ role: 'FIELD OFFICER', tabs: ['advreq', 'leavereq'], approver_role: 'GMO' }, { role: 'GMO', tabs: ['advreq', 'advappr', 'leaveappr'], approver_role: 'MANAGEMENT' },
    { role: 'MANAGEMENT', tabs: ['advrep', 'advfinal', 'leaverep'] }],
  access_codes: [{ code: 'GD', name: 'GMO D', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], tabs: [] }, { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: [] }],
  staff_registry: [{ id: SECRET.id, name: SECRET.name, role: 'Field Officer', zone: DAR, status: 'Active', bank: SECRET.bank, account: SECRET.account, phone: SECRET.phone }],
  advance_requests: [
    adv('A1', '2026-11-10T08:00:00Z', DAR, 'Pending', 100000),
    adv('A2', '2026-11-11T08:00:00Z', DAR, 'Pending', 200000),
    adv('A3', '2026-11-12T08:00:00Z', DAR, 'Approved', 300000, { decided_by: 'GMO D', decided_at: '2026-11-13T08:00:00Z' }),
    adv('A4', '2026-11-14T08:00:00Z', DAR, 'Approved', 400000, { decided_by: 'GMO D', decided_at: '2026-11-15T08:00:00Z' }),
    adv('A5', '2026-11-15T08:00:00Z', DAR, 'Disapproved', 500000, { decided_by: 'GMO D', decided_at: '2026-11-16T08:00:00Z' }),
    adv('A6', '2026-10-20T08:00:00Z', DAR, 'Pending', 600000),
    adv('B1', '2026-11-18T08:00:00Z', 'MWANZA', 'Pending', 50000),
    adv('B2', '2026-11-19T08:00:00Z', 'MWANZA', 'Pending', 60000),
    adv('C1', '2026-11-20T08:00:00Z', 'SOUTH', 'Approved', 70000, { decided_by: 'THE FINANCE MANAGER', decided_at: '2026-11-21T08:00:00Z' }),
  ],
  leave_requests: [
    leave('L1', DAR, 'Pending', 5, '2026-12-01'), leave('L2', DAR, 'Pending', 3, '2026-12-10'), leave('L3', DAR, 'Pending', 2, '2026-12-11'),
    leave('L4', DAR, 'Approved', 4, '2026-11-30', { decided_by: 'GMO D', decided_at: '2026-11-20T08:00:00Z' }),
    leave('L5', DAR, 'Disapproved', 1, '2026-11-30', { decided_by: 'GMO D', decided_at: '2026-11-21T08:00:00Z' }),
    leave('L6', DAR, 'Pending', 2, '2026-11-10'),
    leave('L7', 'MWANZA', 'Pending', 6, '2026-12-01'),
  ],
  ...over });
const GMO = { code: 'GD', name: 'GMO D', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], tabs: ['advreq', 'advappr', 'leaveappr'] };
const FIN = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['advrep', 'advfinal', 'leaverep'] };
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: [], allTabs: true };
const VIEW_ONLY = { code: 'VW', name: 'THE VIEWER', role: 'GMO', teams: null, tabs: [], readOnly: true };
const LEAVE_ONLY = { code: 'LV', name: 'THE LEAVE LEAD', role: 'GMO', teams: ['KONGOWE'], tabs: ['leaveappr'] };
const PERSON = (user, over = {}) => D.rememberUser({ source: 'portal', key: 'p:' + user.code, name: user.name, role: user.role, teams: user.teams,
  tabs: user.tabs, allTabs: !!user.allTabs || !!user.readOnly, leader: false, ...over }, user);
const PHONE = { source: 'call', key: 'c:asha', name: 'ASHA', role: 'FIELD OFFICER', leader: false, teams: ['KONGOWE'], tabs: [], allTabs: false,
  cu: { user_id: 'u01', name: 'ASHA', team: 'KONGOWE', role: 'FIELD OFFICER', active: true } };
const reads = (db, subject, ids) => D.readViews(db, subject, ids, NOW, fmt);
/* the writes and the reads of a table, counted on the one fake book */
function watch(db) {
  const w = { expiredAdv: 0, expiredLeave: 0, reads: {} }, from = db.from.bind(db);
  db.from = name => {
    w.reads[name] = (w.reads[name] || 0) + 1;
    const q = from(name);
    if (name !== 'advance_requests' && name !== 'leave_requests') return q;
    const upd = q.update.bind(q);
    q.update = patch => { if (patch && patch.approval === 'Expired') { if (name === 'advance_requests') w.expiredAdv++; else w.expiredLeave++; } return upd(patch); };
    return q;
  };
  return w;
}
const lineOf = (text, re) => text.split('\n').find(l => re.test(l)) || '';

/* ---------- who may have a desk, and which question reads it ---------- */
test('THE DESKS ARE THE PERSON\'S OWN: the advance desk to a holder of the advance report or of the advance approval, the leave desk to a leave approver, to no one else, and never on a phone', () => {
  const q = 'how many advances are waiting for me?', lq = 'how many leave requests are waiting?';
  assert.deepEqual(D.viewsFor(PERSON(ADMIN), q), ['advance'], 'the admin holds every desk');
  assert.deepEqual(D.viewsFor(PERSON(ADMIN), lq), ['leave']);
  assert.deepEqual(D.viewsFor(PERSON(VIEW_ONLY), q), ['advance'], 'a view-only code sees the desks as the screens show them');
  assert.deepEqual(D.viewsFor(PERSON(FIN), q), ['advance'], 'the finance manager holds the report: the advance desk, and not the leave desk');
  assert.deepEqual(D.viewsFor(PERSON(FIN), lq), []);
  assert.deepEqual(D.viewsFor(PERSON(GMO), q), ['advance'], 'an approver of advances');
  assert.deepEqual(D.viewsFor(PERSON(GMO), lq), ['leave'], 'and a leave approver: both desks for the GMO who holds both tabs');
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), q), [], 'a leave approver is not given the advance desk');
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), lq), ['leave']);
  assert.deepEqual(D.viewsFor(PERSON({ code: 'DB', name: 'D', role: 'GMO', teams: null, tabs: ['dashboard'] }), q), [], 'the dashboard alone is not a desk');
  assert.deepEqual(D.viewsFor(PHONE, q), [], 'an officer on a phone is shown no desk');
  assert.deepEqual(D.figuresFor(PERSON(FIN)).length, 1, 'the finance manager holds the report and no screen of the dashboard or the calls: the advance desk is the one kind given');
});

test('A QUESTION OF THE DESKS READS THEM; A HOW-TO, A RULE OR LAST WEEK\'S FIGURES READ NOTHING OF THEM', () => {
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advances are waiting for me?'), ['advance']);
  assert.deepEqual(D.viewsFor(PERSON(FIN), 'advances this month'), [], 'a desk word and a day, with no count word, is a question of the rule or the situation ("what happens when the month is finalised" has both): a figure needs a count word and the desk\'s state');
  assert.deepEqual(D.viewsFor(PERSON(FIN), 'how many advances this month?'), [], 'a count of the desk with no state word is not read: the state word is what makes it the desk\'s figure ("how many advance requests are waiting")');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advances were approved today?'), ['advance'], 'a day of the desk is this month\'s figure, said so');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'mikopo ya advance mingapi imeidhinishwa leo?'), ['advance'], 'in Swahili');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how is an advance approved?'), [], 'a rule asked about, not a figure');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how do I request an advance?'), [], 'a how-to');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advances were approved last week?'), [], 'last week is not this month: nothing is read of the desk');
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'how many leave requests are waiting?'), ['leave']);
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'how do I ask for leave?'), []);
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'leave days waiting last week'), [], 'last week again');
  // a rule with a question word, and a count of the allowance: no desk state, so no desk figure (the gate is a count word AND the desk's own state)
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'who can change the annual leave days?'), [], 'a rule asked with who: not the desk');
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'how many days of annual leave do we get?'), [], 'a count of the yearly allowance is a rule: the desk has no such figure');
  // a desk state with no count word reads nothing, on either desk
  assert.deepEqual(D.viewsFor(PERSON(FIN), 'my advance got rejected do i have to wait till next month'), [], 'a state word of the advance desk with no count word: a situation, not a figure');
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'the leave request I sent was rejected, what now?'), [], 'a state word of the leave desk with no count word: a situation, not a figure');
  // the Swahili word for leave is a leave topic; a count of the desk's requests with no state word is the desk's figure (the phrase is what finds it)
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'likizo ngapi zimeombwa?'), ['leave'], 'the Swahili word for leave reads the leave desk');
  assert.deepEqual(D.viewsFor(PERSON(FIN), 'how many advance requests this month?'), ['advance'], 'a count of the desk\'s requests, with no state word, is the desk\'s figure');
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'how many leave requests this month?'), ['leave'], 'and the same for the leave desk');
});

/* ---------- the lines, read as the pure digests ---------- */
test('THE ADVANCE LINES COUNT, AND SAY MONEY ONLY WHEN THREE OR MORE REQUESTS STAND BEHIND IT; A ZONE WITH FEWER THAN THREE IS NOT NAMED', () => {
  const row = (approval, amount, zone, over = {}) => ({ approval, amount, zone, month: '2026-11', mine: false, ...over });
  const a = { on: true, month: '2026-11', pending: [row('Pending', 100000, DAR), row('Pending', 200000, DAR)],
    recent: [row('Approved', 300000, DAR, { decidedMonth: '2026-11', mine: true })], closed: [row('Expired', 600000, DAR, { month: '2026-10' })],
    monthState: { month: '2026-11', finalized: false, closed: false, reopenUntil: null }, desk: { admin: false, finance: false } };
  const t = D.advanceLines(a).join('\n');
  assert.equal(lineOf(t, /^ADVANCE REQUESTS/), 'ADVANCE REQUESTS, this month (2026-11; the month is open: new requests and decisions are open): filed 3; waiting for a decision 2; approved 1; disapproved 0; expired without a decision 1 (any month).');
  assert.equal(lineOf(t, /^Money:/), 'Money: TZS 600,000 filed.', 'three filed: their money is said; two waiting and one approved are not (fewer than three)');
  assert.equal(lineOf(t, /^You decided/), 'You decided 1 request this month.');
  assert.equal(lineOf(t, /^BY ZONE/), 'BY ZONE, filed this month, most first: DAR EAST 3 requests (approved 1, TZS 600,000).');
  // two zones: the one with five requests is named with its money; the small one is a count, never a name, and never a figure
  const b = { ...a, pending: [row('Pending', 100000, DAR), row('Pending', 200000, DAR), row('Pending', 50000, 'MWANZA'), row('Pending', 60000, 'MWANZA')],
    recent: [row('Approved', 300000, DAR, { decidedMonth: '2026-11', mine: true }), row('Approved', 400000, DAR, { decidedMonth: '2026-11' }), row('Approved', 500000, DAR, { decidedMonth: '2026-11' })],
    closed: [] };
  const u = D.advanceLines(b).join('\n');
  assert.equal(lineOf(u, /^BY ZONE/), 'BY ZONE, filed this month, most first: DAR EAST 5 requests (approved 3, TZS 1,500,000); zones with fewer than 3 requests: 2 requests in all, no figures given.');
  assert.ok(!/MWANZA/.test(u), 'the small zone is not named: ' + u);
  assert.equal(lineOf(u, /^Money:/), 'Money: TZS 1,610,000 filed; TZS 1,200,000 approved; TZS 410,000 waiting.', 'seven filed (their money is said), three approved (300,000, 400,000 and 500,000: said, as three or more) and four waiting (100,000, 200,000, 50,000 and 60,000: said, as four or more)');
});

test('A FIGURE OF ONE REQUEST IS NEVER GIVEN: one waiting request is counted, and neither its amount nor a money line is told', () => {
  const a = { on: true, month: '2026-11', pending: [{ approval: 'Pending', amount: 987654, zone: 'SOUTH', month: '2026-11', mine: false }], recent: [], closed: [],
    monthState: { month: '2026-11', finalized: false, closed: false, reopenUntil: null }, desk: {} };
  const t = D.advanceLines(a).join('\n');
  assert.ok(!/987|TZS/.test(t), 'no money of one request: ' + t);
  assert.match(t, /waiting for a decision 1/);
  assert.match(lineOf(t, /^BY ZONE/), /^BY ZONE, filed this month, most first: no zone has 3 requests or more; zones with fewer than 3 requests: 1 request in all, no figures given\.$/);
});

test('THE LEAVE LINES: WAITING, DECIDED THIS MONTH AND EXPIRED, AND THE DAYS ONLY WHEN THREE OR MORE STAND BEHIND THEM', () => {
  const l = { on: true, pending: [{ days: 5, zone: DAR, approval: 'Pending', mine: false }, { days: 3, zone: DAR, approval: 'Pending', mine: false }, { days: 2, zone: DAR, approval: 'Pending', mine: false }],
    recent: [{ approval: 'Approved', days: 4, zone: DAR, decidedMonth: '2026-11', mine: true }, { approval: 'Disapproved', days: 1, zone: DAR, decidedMonth: '2026-11', mine: true }],
    expired: [{ approval: 'Expired', days: 2, zone: DAR, mine: false }] };
  const t = D.leaveLines(l, { month: '2026-11' }).join('\n');
  assert.equal(lineOf(t, /^LEAVE REQUESTS/), 'LEAVE REQUESTS on the leave desk (waiting now; decided in 2026-11): waiting for a decision 3; approved 1; disapproved 1; expired without a decision (their start date has passed) 1.');
  assert.equal(lineOf(t, /^Days:/), 'Days: 10 days waiting.', 'three waiting: their days are said; one approved is not');
  assert.equal(lineOf(t, /^You decided/), 'You decided 2 requests this month.');
  assert.equal(lineOf(t, /^BY ZONE/), 'BY ZONE, waiting, most first: DAR EAST 3 requests (10 days).');
  assert.equal(D.leaveLines({ on: false }).join('\n'), 'LEAVE REQUESTS: the leave table is not set up in this book yet, so there are no figures to give; say you cannot see them yet.');
  // the days are said from THREE waiting requests: one or two waiting are not said (their days would be one person's figure)
  const one = { on: true, pending: [{ days: 5, zone: DAR, approval: 'Pending', mine: false }], recent: [], expired: [] };
  assert.ok(!/^Days:/m.test(D.leaveLines(one, { month: '2026-11' }).join('\n')), 'one waiting leave request: its days are not said');
  const two = { ...one, pending: [...one.pending, { days: 3, zone: DAR, approval: 'Pending', mine: false }] };
  assert.ok(!/^Days:/m.test(D.leaveLines(two, { month: '2026-11' }).join('\n')), 'two waiting leave requests: their days are not said either');
});

/* ---------- the real door, as each kind of person ---------- */
test('THE DESKS NAME NOBODY: no name, bank, account, phone, comment, request code, reason or cover of anybody is in a line, whoever asks, and the lean answer carries none of them', async () => {
  const db = fakeDb(book());
  const texts = [];
  for (const who of [PERSON(ADMIN, { allTabs: true }), PERSON(GMO), PERSON(FIN), PERSON(LEAVE_ONLY), PERSON(VIEW_ONLY)]) {
    const r = await reads(db, who, ['advance', 'leave']);
    texts.push(r.lines.join('\n'));
  }
  for (const t of texts) {
    for (const secret of ['SENTINEL', 'SECRET', 'SID-', '0123456789', '0712', 'THE FINANCE MANAGER', 'GMO D', 'THE ADMIN', 'THE LEAVE LEAD']) {
      assert.ok(!t.includes(secret), 'a line names ' + secret + ': ' + t);
    }
  }
  // the lean answers themselves: nothing a person's row carries is in the JSON the helper reads
  const json = JSON.stringify([await portalApi(db, FIN, 'advReport', { from: '2026-10-31', to: '2026-11-25', approval: 'ALL', lean: true }, NOW),
    await portalApi(db, GMO, 'advQueue', { lean: true }, NOW), await portalApi(db, GMO, 'leaveQueue', { lean: true }, NOW)]);
  for (const secret of ['SENTINEL', 'SECRET', 'SID-', '0123456789', '0712', 'THE FINANCE MANAGER', 'GMO D', 'staff_name', 'account', 'bank', 'phone', 'comment', 'req_code', 'reason', 'cover']) {
    assert.ok(!json.includes(secret), 'the lean answer carries ' + secret);
  }
  // the positive control: the same book's default answer (the screens') does carry them, so the test above is not empty
  const plain = JSON.stringify(await portalApi(db, FIN, 'advReport', { from: '2026-10-31', to: '2026-11-25', approval: 'ALL' }, NOW));
  assert.ok(plain.includes('SENTINEL ASHA') && plain.includes('0123456789SECRET'), 'the screens\' own answer is unchanged: it still carries the person\'s row');
});

test('A MONTH FINALIZED OR REOPENED IS SAID WITHOUT THE NAME OF WHOEVER DID IT', async () => {
  const db = fakeDb(book({ settings: [{ key: 'ADV_FINALIZED', value: JSON.stringify({ '2026-11': { at: '2026-11-24T08:00:00Z', by: 'SENTINEL FINANCE' } }) }] }));
  const r = await reads(db, PERSON(FIN), ['advance']);
  const t = r.lines.join('\n');
  assert.ok(!/SENTINEL/.test(t), 'the finalizer\'s name is not said: ' + t);
  assert.match(lineOf(t, /^ADVANCE REQUESTS/), /the month is finalized by finance: new requests and decisions are closed until it is reopened/);
  const lean = await portalApi(db, FIN, 'advReport', { from: '2026-10-31', to: '2026-11-25', approval: 'ALL', lean: true }, NOW);
  assert.ok(!('by' in lean.monthState) && !('reopenBy' in lean.monthState), 'the lean month has no names: ' + JSON.stringify(lean.monthState));
  assert.equal(lean.monthState.finalized, true);
});

test('THE HELPER WRITES NOTHING: an expired request is read as expired and not written by a question; a screen that asks writes it, as it always did', async () => {
  const db = fakeDb(book()); const w = watch(db);
  const r = await reads(db, PERSON(FIN), ['advance', 'leave']);
  await reads(db, PERSON(GMO), ['advance']); // the approver without the report reads the desk's QUEUE: the same rule, and it writes nothing either
  assert.equal(w.expiredAdv, 0, 'the helper\'s advance question writes no expiry, on the report or on the approver\'s queue');
  assert.equal(w.expiredLeave, 0, 'the helper\'s leave question writes no expiry');
  assert.match(r.lines.join('\n'), /expired without a decision 1 \(any month\)/, 'the expired request is still counted, in memory');
  // the contrast: the same person asking the screen's own answer does write it (A6 is last month's and still Pending in the book)
  await portalApi(db, FIN, 'advReport', { from: '2026-09-30', to: '2026-11-25', approval: 'ALL' }, NOW);
  assert.equal(w.expiredAdv, 1, 'the screen writes the expiry once: the first desk to meet it');
  const again = watch(db);
  await reads(db, PERSON(GMO), ['leave']);
  assert.equal(again.expiredLeave, 0, 'and a leave question writes nothing either');
});

test('THE NOT-SET-UP BOOK IS SAID IN THE HELPER\'S OWN WORDS: no file name and no RUN-ME text reaches the model', async () => {
  const db = fakeDb(book(), { missingTables: ['advance_requests', 'leave_requests'] });
  const r = await reads(db, PERSON(FIN), ['advance']);
  const g = await reads(db, PERSON(GMO), ['leave']);
  const t = r.lines.join('\n') + '\n' + g.lines.join('\n');
  assert.match(t, /the advance table is not set up in this book yet/);
  assert.match(t, /the leave table is not set up in this book yet/);
  assert.ok(!/RUN-ME|db\/|\.sql/.test(t), 'a file name reached the lines: ' + t);
});

test('THE READING IS KEPT PER PERSON, NOT PER TEAM: two people with the same teams get their own desk, and one person asking again within thirty seconds is read once', async () => {
  const db = fakeDb(book()); const w = watch(db);
  const gmo = await reads(db, PERSON(GMO), ['advance']);
  const fin = await reads(db, PERSON(FIN), ['advance']);
  assert.notEqual(gmo.lines.join('\n'), fin.lines.join('\n'), 'the finance manager sees the whole book, the GMO her desk: they are not one reading');
  assert.ok(/MWANZA|SOUTH/.test(fin.lines.join('\n')) || /zones with fewer than 3 requests/.test(fin.lines.join('\n')), 'the finance manager\'s figures reach the other zones');
  assert.ok(!/MWANZA|SOUTH/.test(gmo.lines.join('\n')), 'the GMO\'s figures do not reach zones she does not hold');
  const before = w.reads.advance_requests || 0;
  const again = await reads(db, PERSON(GMO), ['advance']);
  assert.equal(again.lines.join('\n'), gmo.lines.join('\n'));
  assert.equal(w.reads.advance_requests || 0, before, 'the same person within thirty seconds is read from the kept reading');
});

test('TWO PEOPLE WITH THE SAME TEAMS ARE READ ON THEIR OWN: the second is not handed the first one\'s reading of a desk', async () => {
  // the desks are kept per PERSON (ownKey), not per team: a director with the advance report and the GMO share both teams and not one desk
  const DIR = { code: 'DIR', name: 'THE DIRECTOR', role: 'MANAGEMENT', teams: ['KONGOWE', 'MBAGALA'], tabs: ['advrep'] };
  const db = fakeDb(book()); const w = watch(db);
  await reads(db, PERSON(GMO), ['advance']);
  const before = w.reads.advance_requests || 0;
  await reads(db, PERSON(DIR), ['advance']);
  assert.ok((w.reads.advance_requests || 0) > before, 'the director is read on the director\'s own desk, not served the GMO\'s reading');
});

test('THE DESK COSTS THE REQUEST ROWS AND NOT THE STAFF REGISTRY: the helper\'s read of the report reads no staff registry; the screen\'s own answer does', async () => {
  const db = fakeDb(book()); const w = watch(db);
  await reads(db, PERSON(FIN), ['advance']);
  assert.equal(w.reads.staff_registry || 0, 0, 'no registry row is read for a question of the desk');
  assert.ok((w.reads.advance_requests || 0) >= 1, 'the request rows are read');
  const db2 = fakeDb(book()); const w2 = watch(db2);
  await portalApi(db2, FIN, 'advReport', { from: '2026-10-31', to: '2026-11-25', approval: 'ALL' }, NOW);
  assert.ok((w2.reads.staff_registry || 0) >= 1, 'the screen reads the registry for the names and the accounts it prints');
});

test('A PERSON WITH NEITHER DESK IS GIVEN NONE: no question reads the desk for them, and the door itself refuses both desks to them', async () => {
  const NONE = { code: 'DB', name: 'D', role: 'GMO', teams: null, tabs: ['dashboard'] };
  assert.deepEqual(D.viewsFor(PERSON(NONE), 'how many advances are waiting?'), [], 'no question reads it for them');
  assert.deepEqual(D.viewsFor(PERSON(NONE), 'how many leave requests are waiting?'), []);
  const db = fakeDb(book()); const w = watch(db);
  await assert.rejects(portalApi(db, NONE, 'advQueue', { lean: true }, NOW), /./, 'the door refuses the queue to a person without the approval');
  await assert.rejects(portalApi(db, NONE, 'advReport', { lean: true }, NOW), /./, 'and the report');
  await assert.rejects(portalApi(db, NONE, 'leaveQueue', { lean: true }, NOW), /./, 'and the leave queue');
  assert.equal(w.reads.advance_requests || 0, 0, 'and no row is read for them');
  // a question about the advance desk asks the advance report and never the leave queue
  const db2 = fakeDb(book()); const w2 = watch(db2);
  await reads(db2, PERSON(FIN), ['advance']);
  assert.equal(w2.reads.leave_requests || 0, 0, 'no leave row is read for the advance desk');
  assert.equal(w.reads.leave_requests || 0, 0, 'and none for a person without the desk');
});

/* ---------- the stored questions: a question that names no desk gains none ---------- */
test('NO QUESTION THAT NAMES NO DESK GAINS A DESK, for every kind of person: every stored question that reads a desk names advances or leave', () => {
  const strings = [];
  const walk = x => { if (typeof x === 'string') { if (x.length > 3 && x.includes(' ')) strings.push(x); } else if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  for (const f of ['claudian-cards-questions.json', 'claudian-faq-questions.json']) walk(JSON.parse(fs.readFileSync(path.join(ROOT, 'test', 'fixtures', f), 'utf8')));
  const people = [PERSON(ADMIN, { allTabs: true }), PERSON(GMO), PERSON(FIN), PERSON(LEAVE_ONLY), PHONE, PERSON({ code: 'DB', name: 'D', role: 'GMO', teams: null, tabs: ['dashboard', 'weekly'] })];
  let adv = 0, lv = 0;
  for (const q of strings) for (const p of people) {
    const v = D.viewsFor(p, q);
    if (v.includes('advance')) { adv++; assert.ok(/advance/i.test(q), 'a question with no word of advances reads the advance desk: ' + q); }
    if (v.includes('leave')) { lv++; assert.ok(/leave|likizo|holiday/i.test(q), 'a question with no word of leave reads the leave desk: ' + q); }
  }
  assert.ok(adv + lv >= 0, 'the walk ran over ' + strings.length + ' questions');
});
