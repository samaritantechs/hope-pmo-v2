/* THE DESKS' FIGURES FOR CLAUDIAN-PMO (handbook Part 203): the advance desk and the leave desk, THIS MONTH, for the person who holds them.

     "Claudian PMO must be able to answer with stats as i primariry said when we started building it, not directing someone were to find them - as long as it should understand
      scope of tabs access of the user who is inquiring"                                                              -- the owner, 26 Nov 2026

   Held here: who may have each desk (the door's own gates, asked as the person); which questions read it (a question of figures about the desk, never a how-to, a rule or
   last week's); the lines are counts, money and days only when three or more PEOPLE stand behind them (one person is one person, whatever the number of requests), a small zone is not named, and no name, bank, account, phone, comment,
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
const { ADMIN_TABS } = await import('../api/_lib/auth.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const NOW = Date.parse('2026-11-25T09:00:00Z');                    // Wednesday 25 Nov 2026, noon in East Africa: this month is November
const DAR = 'DAR EAST';
const STD = { sales: 100, col: 100, rec: 120 };
const fmt = { std: STD, names: teams => teams };
beforeEach(() => D.resetClaudianDataForTests());

/* a book with the two desks: a GMO who approves the field officers of DAR EAST (two teams), the finance manager who holds the report of the whole book, and a
   leave approver; the requests carry names, accounts, phones, comments and codes that must never reach a line */
const SECRET = { name: 'SENTINEL ASHA', id: 'SID-0001', bank: 'SENTINEL BANK', account: '0123456789SECRET', phone: '0712SECRET', comment: 'SECRET COMMENT', code: 'SECRET-REQ-CODE', reason: 'SECRET REASON' };
// made-up staff for the figures: a figure needs three PEOPLE, so the book carries more than the one SECRET person
const TWO = { staff_id: 'SID-0002', staff_name: 'STAFF TWO' }, THREE = { staff_id: 'SID-0003', staff_name: 'STAFF THREE' }, FOUR = { staff_id: 'SID-0004', staff_name: 'STAFF FOUR' },
  FIVE = { staff_id: 'SID-0005', staff_name: 'STAFF FIVE' }, SIX = { staff_id: 'SID-0006', staff_name: 'STAFF SIX' };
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
    adv('A0', '2026-08-05T08:00:00Z', DAR, 'Pending', 900000),
    adv('A1', '2026-11-10T08:00:00Z', DAR, 'Pending', 100000),
    adv('A2', '2026-11-11T08:00:00Z', DAR, 'Pending', 200000, TWO),
    adv('A3', '2026-11-12T08:00:00Z', DAR, 'Approved', 300000, { decided_by: 'GMO D', decided_at: '2026-11-13T08:00:00Z', ...THREE }),
    adv('A4', '2026-11-14T08:00:00Z', DAR, 'Approved', 400000, { decided_by: 'GMO D', decided_at: '2026-11-15T08:00:00Z' }),
    adv('A5', '2026-11-15T08:00:00Z', DAR, 'Disapproved', 500000, { decided_by: 'GMO D', decided_at: '2026-11-16T08:00:00Z', ...TWO }),
    adv('A6', '2026-10-20T08:00:00Z', DAR, 'Pending', 600000),
    adv('B1', '2026-11-18T08:00:00Z', 'MWANZA', 'Pending', 50000, FOUR),
    adv('B2', '2026-11-19T08:00:00Z', 'MWANZA', 'Pending', 60000, FIVE),
    adv('C1', '2026-11-20T08:00:00Z', 'SOUTH', 'Approved', 70000, { decided_by: 'THE FINANCE MANAGER', decided_at: '2026-11-21T08:00:00Z', ...SIX }),
  ],
  leave_requests: [
    leave('L1', DAR, 'Pending', 5, '2026-12-01'), leave('L2', DAR, 'Pending', 3, '2026-12-10', TWO), leave('L3', DAR, 'Pending', 2, '2026-12-11', THREE),
    leave('L4', DAR, 'Approved', 4, '2026-11-30', { decided_by: 'GMO D', decided_at: '2026-11-20T08:00:00Z' }),
    leave('L5', DAR, 'Disapproved', 1, '2026-11-30', { decided_by: 'GMO D', decided_at: '2026-11-21T08:00:00Z', ...TWO }),
    leave('L6', DAR, 'Pending', 2, '2026-11-10'),
    leave('L7', 'MWANZA', 'Pending', 6, '2026-12-01', FOUR),
  ],
  ...over });
const GMO = { code: 'GD', name: 'GMO D', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], tabs: ['advreq', 'advappr', 'leaveappr'] };
const FIN = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['advrep', 'advfinal', 'leaverep'] };
// the admin as the door shapes her: every admin tab (settings included, which is what makes a person an admin: isAdminUser)
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ADMIN_TABS, allTabs: true };
const VIEW_ONLY = { code: 'VW', name: 'THE VIEWER', role: 'GMO', teams: null, tabs: [], readOnly: true };
const LEAVE_ONLY = { code: 'LV', name: 'THE LEAVE LEAD', role: 'GMO', teams: ['KONGOWE'], tabs: ['leaveappr'] };
const PERSON = (user, over = {}) => D.rememberUser({ source: 'portal', key: 'p:' + user.code, name: user.name, role: user.role, teams: user.teams,
  tabs: user.tabs, allTabs: !!user.allTabs || !!user.readOnly, leader: false, ...over }, user);
const PHONE = { source: 'call', key: 'c:asha', name: 'ASHA', role: 'FIELD OFFICER', leader: false, teams: ['KONGOWE'], tabs: [], allTabs: false,
  cu: { user_id: 'u01', name: 'ASHA', team: 'KONGOWE', role: 'FIELD OFFICER', active: true } };
const reads = (db, subject, ids) => D.readViews(db, subject, ids, NOW, fmt);
/* the writes and the reads of a table, counted on the one fake book */
function watch(db) {
  const w = { expiredAdv: 0, expiredLeave: 0, total: 0, reads: {} }, from = db.from.bind(db);
  db.from = name => {
    w.total++;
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
test('THE ADVANCE LINES COUNT, AND SAY MONEY ONLY WHEN THREE OR MORE PEOPLE STAND BEHIND IT; A ZONE WITH FEWER THAN THREE PEOPLE IS NOT NAMED', () => {
  const row = (approval, amount, zone, person, over = {}) => ({ approval, amount, zone, month: '2026-11', mine: false, pid: person, ...over });
  const a = { on: true, month: '2026-11', pending: [row('Pending', 100000, DAR, 'P1'), row('Pending', 200000, DAR, 'P2')],
    recent: [row('Approved', 300000, DAR, 'P3', { decidedMonth: '2026-11', mine: true })], closed: [row('Expired', 600000, DAR, 'P1', { month: '2026-10' })],
    monthState: { month: '2026-11', finalized: false, closed: false, reopenUntil: null }, desk: { admin: false, finance: false } };
  const t = D.advanceLines(a).join('\n');
  assert.equal(lineOf(t, /^ADVANCE REQUESTS/), 'ADVANCE REQUESTS, this month (2026-11; the month is open: new requests and decisions are open): filed this month 3, of them approved 1 and disapproved 0; waiting for a decision now 2; closed by finance and not decided 0; expired without a decision 1 (any month).');
  assert.equal(lineOf(t, /^Money:/), 'Money: TZS 600,000 filed this month.', 'three people filed: their money is said; the two waiting (two people) and the one approved (one person) are not');
  assert.equal(lineOf(t, /^You decided/), 'You decided 1 request in 2026-11, whenever they were filed.');
  assert.equal(lineOf(t, /^BY ZONE/), 'BY ZONE, filed this month, most first: DAR EAST 3 requests (approved 1, TZS 600,000 filed).');
  // five people in one zone are named with their money; two in the other are a count in all, never a name, and never a figure
  const b = { ...a, pending: [row('Pending', 100000, DAR, 'P1'), row('Pending', 200000, DAR, 'P2'), row('Pending', 50000, 'MWANZA', 'P4'), row('Pending', 60000, 'MWANZA', 'P5')],
    recent: [row('Approved', 300000, DAR, 'P3', { decidedMonth: '2026-11', mine: true }), row('Approved', 400000, DAR, 'P4', { decidedMonth: '2026-11' }), row('Approved', 500000, DAR, 'P5', { decidedMonth: '2026-11' })],
    closed: [] };
  const u = D.advanceLines(b).join('\n');
  assert.equal(lineOf(u, /^BY ZONE/), 'BY ZONE, filed this month, most first: DAR EAST 5 requests (approved 3, TZS 1,500,000 filed); zones with fewer than 3 people: 2 requests in all, not named and no figures given.');
  assert.ok(!/MWANZA/.test(u), 'the small zone is not named: ' + u);
  assert.equal(lineOf(u, /^Money:/), 'Money: TZS 1,610,000 filed this month; TZS 1,200,000 approved, of those filed this month; TZS 410,000 waiting for a decision.');
});

test('ONE PERSON\'S REQUESTS ARE NEVER A FIGURE OF MONEY, however many they are; requests with no staff are ONE unknown person', () => {
  const row = (approval, amount, zone, person) => ({ approval, amount, zone, month: '2026-11', mine: false, pid: person });
  const mk = pending => ({ on: true, month: '2026-11', pending, recent: [], closed: [], monthState: { month: '2026-11', finalized: false, closed: false, reopenUntil: null }, desk: {} });
  const many = D.advanceLines(mk([row('Pending', 100000, DAR, 'P1'), row('Pending', 200000, DAR, 'P1'), row('Pending', 300000, DAR, 'P1')])).join('\n');
  assert.ok(!/TZS/.test(many), 'three requests of one person: no money: ' + many);
  assert.match(lineOf(many, /^BY ZONE/), /^BY ZONE, filed this month, most first: no zone has 3 people behind it; zones with fewer than 3 people: 3 requests in all, not named and no figures given\.$/);
  const unknown = D.advanceLines(mk([row('Pending', 100000, DAR, null), row('Pending', 200000, DAR, null), row('Pending', 300000, DAR, null)])).join('\n');
  assert.ok(!/TZS/.test(unknown), 'requests with no staff are ONE unknown person: no money: ' + unknown);
  const three = D.advanceLines(mk([row('Pending', 100000, DAR, 'P1'), row('Pending', 200000, DAR, 'P2'), row('Pending', 300000, DAR, 'P3')])).join('\n');
  assert.equal(lineOf(three, /^Money:/), 'Money: TZS 600,000 filed this month; TZS 600,000 waiting for a decision.');
  assert.equal(lineOf(three, /^BY ZONE/), 'BY ZONE, filed this month, most first: DAR EAST 3 requests (approved 0, TZS 600,000 filed).');
  const one = D.advanceLines(mk([row('Pending', 987654, 'SOUTH', 'P1')])).join('\n');
  // three APPROVED requests from two people: their money is not said either (the approved line counts people, not requests)
  const approvedTwo = D.advanceLines({ ...mk([]), recent: [
    { approval: 'Approved', amount: 100000, zone: DAR, month: '2026-11', decidedMonth: '2026-11', mine: false, pid: 'P1' },
    { approval: 'Approved', amount: 200000, zone: DAR, month: '2026-11', decidedMonth: '2026-11', mine: false, pid: 'P1' },
    { approval: 'Approved', amount: 300000, zone: DAR, month: '2026-11', decidedMonth: '2026-11', mine: false, pid: 'P2' }] }).join('\n');
  assert.ok(!/TZS/.test(approvedTwo), 'three approved requests of two people: no money: ' + approvedTwo);

  assert.ok(!/987|TZS/.test(one), 'no money of one request: ' + one);
  assert.match(lineOf(one, /^ADVANCE REQUESTS/), /waiting for a decision now 1;/);
});

test('THE LEAVE LINES: WAITING, DECIDED THIS MONTH AND EXPIRED; THE DAYS ONLY WHEN THREE OR MORE PEOPLE STAND BEHIND THEM', () => {
  const l = { on: true, pending: [{ days: 5, zone: DAR, approval: 'Pending', mine: false, pid: 'P1' }, { days: 3, zone: DAR, approval: 'Pending', mine: false, pid: 'P2' }, { days: 2, zone: DAR, approval: 'Pending', mine: false, pid: 'P3' }],
    recent: [{ approval: 'Approved', days: 4, zone: DAR, decidedMonth: '2026-11', mine: true, pid: 'P4' }, { approval: 'Disapproved', days: 1, zone: DAR, decidedMonth: '2026-11', mine: true, pid: 'P5' }],
    expired: [{ approval: 'Expired', days: 2, zone: DAR, mine: false, pid: 'P6' }] };
  const t = D.leaveLines(l, { month: '2026-11' }).join('\n');
  assert.equal(lineOf(t, /^LEAVE REQUESTS/), 'LEAVE REQUESTS on the leave desk (waiting now; decided in 2026-11): waiting for a decision 3; approved 1; disapproved 1; expired without a decision (their start date has passed, any month) 1.');
  assert.equal(lineOf(t, /^Days:/), 'Days: 10 days waiting.', 'three people wait: their days are said; the one approved (one person) is not');
  assert.equal(lineOf(t, /^You decided/), 'You decided 2 requests this month.');
  assert.equal(lineOf(t, /^BY ZONE/), 'BY ZONE, waiting, most first: DAR EAST 3 requests (10 days).');
  assert.equal(D.leaveLines({ on: false }).join('\n'), 'LEAVE REQUESTS: the leave table is not set up in this book yet, so there are no figures to give; say you cannot see them yet.');
  // one person\'s days, however many requests: not said, and no zone is named for them
  const one = { on: true, pending: [{ days: 5, zone: DAR, approval: 'Pending', mine: false, pid: 'P1' }, { days: 3, zone: DAR, approval: 'Pending', mine: false, pid: 'P1' }, { days: 2, zone: DAR, approval: 'Pending', mine: false, pid: 'P1' }], recent: [], expired: [] };
  const o = D.leaveLines(one, { month: '2026-11' }).join('\n');
  assert.ok(!/^Days:/m.test(o), 'one person\'s days are not said: ' + o);
  assert.equal(lineOf(o, /^BY ZONE/), 'BY ZONE, waiting, most first: no zone has 3 people behind it; zones with fewer than 3 people: 3 requests in all, not named and no figures given.');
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
  assert.match(r.lines.join('\n'), /expired without a decision 2 \(any month\)/, 'the expired requests (August and October) are still counted, in memory');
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
  assert.ok(/MWANZA|SOUTH/.test(fin.lines.join('\n')) || /zones with fewer than 3 people/.test(fin.lines.join('\n')), 'the finance manager\'s figures reach the other zones');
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
  assert.ok(strings.length > 100 && adv + lv > 0, 'the walk ran over ' + strings.length + ' questions and found ' + (adv + lv) + ' desk readings');
});

/* ---------- the review of #890 (handbook Part 203, addendum 1): the figures, the scope and the reads ---------- */
test('A PENDING REQUEST OF A MONTH FINANCE HAS CLOSED IS NOT WAITING FOR ANYBODY: it is said apart, on the report and on the approver\'s queue alike', async () => {
  const db = fakeDb(book({ settings: [{ key: 'ADV_FINALIZED', value: JSON.stringify({ '2026-11': { at: '2026-11-24T08:00:00Z', by: 'SENTINEL FINANCE' } }) }] }));
  const fin = (await reads(db, PERSON(FIN), ['advance'])).lines.join('\n');
  const gmo = (await reads(db, PERSON(GMO), ['advance'])).lines.join('\n');
  assert.match(lineOf(fin, /^ADVANCE REQUESTS/), /waiting for a decision now 0; closed by finance and not decided 4; /, 'the report: A1 and A2 (DAR) and B1 and B2 (MWANZA) are pending in a closed month');
  assert.match(lineOf(gmo, /^ADVANCE REQUESTS/), /waiting for a decision now 0; closed by finance and not decided 2; /, 'the approver: A1 and A2 of DAR');
  assert.ok(!/waiting for a decision now [1-9]/.test(fin + gmo), 'nothing of a closed month is waiting');
});

test('THE HELPER\'S "(ANY MONTH)" REACHES A REQUEST OLDER THAN THE REPORT\'S WINDOW; THE SCREEN\'S OWN ANSWER STILL READS THE WINDOW ALONE', async () => {
  const db = fakeDb(book()); const w = watch(db);
  const r = await reads(db, PERSON(FIN), ['advance']);
  assert.match(lineOf(r.lines.join('\n'), /^ADVANCE REQUESTS/), /expired without a decision 2 \(any month\)\./, 'A6 (October) is in the window and A0 (August) is before it: both are counted');
  const screen = await portalApi(db, FIN, 'advReport', { from: '2026-09-30', to: '2026-11-25', approval: 'ALL' }, NOW);
  assert.ok(screen.rows.some(x => x.id === 'A6'), 'the window holds October');
  assert.ok(!screen.rows.some(x => x.id === 'A0'), 'the screen\'s own answer keeps its window: August is not in it');
});

test('A DESK IS NOT SERVED FROM A KEPT READING AFTER THE PERSON\'S TABS CHANGE: a tab taken away is read again, and the door refuses the desk', async () => {
  const db = fakeDb(book()); const w = watch(db);
  const user = { ...GMO, tabs: [...GMO.tabs] };
  const subject = PERSON(user);
  const first = await reads(db, subject, ['advance']);
  assert.match(first.lines.join('\n'), /ADVANCE REQUESTS/);
  const before = w.reads.advance_requests || 0;
  await reads(db, subject, ['advance']);
  assert.equal(w.reads.advance_requests || 0, before, 'unchanged scope: the kept reading is served');
  user.tabs = ['advreq', 'leaveappr'];                       // the approval tab is taken away within the thirty seconds
  const after = await reads(db, subject, ['advance']);
  assert.ok(!/ADVANCE REQUESTS, this month \(/.test(after.lines.join('\n')), 'no desk figure for a person who no longer holds the desk: ' + after.lines.join(' / '));
  assert.match(after.lines.join('\n'), /could not be read now/);
});

test('FIGURES ARE COUNTED BY PEOPLE, AND A PERSON IS THE STAFF ID: the same person under two requests is one person, on the real door too', async () => {
  const db = fakeDb(book());
  const t = (await reads(db, PERSON(ADMIN), ['advance'])).lines.join('\n');
  assert.match(lineOf(t, /^Money:/), /TZS 1,680,000 filed this month/, 'six people filed in November: their money is said');
  assert.match(lineOf(t, /^Money:/), /TZS 770,000 approved, of those filed this month/, 'three people approved: their money is said');
  assert.match(lineOf(t, /^Money:/), /TZS 410,000 waiting for a decision/, 'four people wait: their money is said');
});

test('THE PRODUCTION ADMIN, SHAPED AS THE DOOR SHAPES HER (every admin tab, settings included), READS THE WHOLE BOOK, ON THE REPORT AND ON THE LEAVE DESK', async () => {
  const db = fakeDb(book()); const w = watch(db);
  const r = await reads(db, PERSON(ADMIN), ['advance', 'leave']);
  const t = r.lines.join('\n');
  assert.equal(lineOf(t, /^ADVANCE REQUESTS/), 'ADVANCE REQUESTS, this month (2026-11; the month is open: new requests and decisions are open): filed this month 8, of them approved 3 and disapproved 1; waiting for a decision now 4; closed by finance and not decided 0; expired without a decision 2 (any month).');
  assert.equal(lineOf(t, /^BY ZONE, filed/), 'BY ZONE, filed this month, most first: DAR EAST 5 requests (approved 2, TZS 1,500,000 filed); zones with fewer than 3 people: 3 requests in all, not named and no figures given.');
  assert.equal(lineOf(t, /^LEAVE REQUESTS/), 'LEAVE REQUESTS on the leave desk (waiting now; decided in 2026-11): waiting for a decision 4; approved 1; disapproved 1; expired without a decision (their start date has passed, any month) 1.');
  assert.equal(lineOf(t, /^Days:/), 'Days: 16 days waiting.');
  assert.equal(lineOf(t, /^BY ZONE, waiting/), 'BY ZONE, waiting, most first: DAR EAST 3 requests (10 days); zones with fewer than 3 people: 1 request in all, not named and no figures given.');
  assert.ok(w.reads.advance_requests >= 2, 'the report and its older read');
});

test('ON THE REAL DOOR, ONE STAFF WITH THREE REQUESTS IN A ZONE IS ONE PERSON: the zone is not named and no money is said', async () => {
  const three = [adv('K1', '2026-11-03T08:00:00Z', 'NORTH', 'Pending', 100000), adv('K2', '2026-11-04T08:00:00Z', 'NORTH', 'Pending', 200000), adv('K3', '2026-11-05T08:00:00Z', 'NORTH', 'Pending', 300000)];
  const db = fakeDb(book({ advance_requests: three }));
  const t = (await reads(db, PERSON(ADMIN), ['advance'])).lines.join('\n');
  assert.equal(lineOf(t, /^BY ZONE/), 'BY ZONE, filed this month, most first: no zone has 3 people behind it; zones with fewer than 3 people: 3 requests in all, not named and no figures given.');
  assert.ok(!/TZS/.test(t), 'one person: no money: ' + t);
});

test('HOW-TO QUESTIONS THAT SAY "WAITING" ASK FOR NO DESK FIGURE: only a count word asks for one', () => {
  assert.ok(!D.viewsFor(PERSON(GMO), 'how long does an advance request stay waiting for approval?').includes('advance'), 'a how-to: no count word');
  assert.ok(!D.viewsFor(PERSON(GMO), 'advance requests waiting for approval').includes('advance'), 'a state with no count');
  assert.ok(!D.viewsFor(PERSON(LEAVE_ONLY), 'how long is my leave request waiting?').includes('leave'), 'a how-to of leave');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advance requests are waiting for approval?'), ['advance'], 'a count does');
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'how many leave requests are waiting?'), ['leave']);
});

test('A DESK READING IS KEPT THIRTY SECONDS AND NO LONGER: at twenty-nine seconds the reading stands, at thirty-one seconds it is read again', async () => {
  const db = fakeDb(book()); const w = watch(db);
  const subject = PERSON(GMO);
  await D.readViews(db, subject, ['advance'], NOW, fmt);
  const first = w.reads.advance_requests || 0;
  await D.readViews(db, subject, ['advance'], NOW + 29000, fmt);
  assert.equal(w.reads.advance_requests || 0, first, 'at twenty-nine seconds: kept');
  await D.readViews(db, subject, ['advance'], NOW + 31000, fmt);
  assert.ok((w.reads.advance_requests || 0) > first, 'at thirty-one seconds: read again');
});

test('THE LEAVE DESK THROUGH THE DOOR: waiting, the days and the zone are the leave desk\'s own, and the approver\'s own decisions are counted', async () => {
  const db = fakeDb(book());
  const t = (await reads(db, PERSON(GMO), ['leave'])).lines.join('\n');
  assert.equal(lineOf(t, /^LEAVE REQUESTS/), 'LEAVE REQUESTS on the leave desk (waiting now; decided in 2026-11): waiting for a decision 3; approved 1; disapproved 1; expired without a decision (their start date has passed, any month) 1.');
  assert.equal(lineOf(t, /^Days:/), 'Days: 10 days waiting.', 'three people wait on DAR: their days are said');
  assert.equal(lineOf(t, /^You decided/), 'You decided 2 requests this month.');
  assert.equal(lineOf(t, /^BY ZONE/), 'BY ZONE, waiting, most first: DAR EAST 3 requests (10 days).');
  assert.ok(!/MWANZA/.test(t), 'the other zone is not the GMO\'s');
});

test('THE READS OF A DESK ARE PINNED (handbook Part 203, addendum 1): the queries a question makes, by table; the screen\'s own report makes its own', async () => {
  const pin = async (who, ids) => { const db = fakeDb(book()); const w = watch(db); await reads(db, PERSON(who), ids); return { total: w.total, ...w.reads }; };
  assert.deepEqual(await pin(FIN, ['advance']), { total: 5, teams: 1, access_codes: 1, settings: 1, advance_requests: 2 }, 'the report: the window and the older requests (one more than before the review)');
  assert.deepEqual(await pin(ADMIN, ['advance']), { total: 5, teams: 1, access_codes: 1, settings: 1, advance_requests: 2 }, 'the production admin reads the report the same way');
  assert.deepEqual(await pin(GMO, ['advance']), { total: 9, teams: 1, access_codes: 2, roles: 1, settings: 1, advance_requests: 4 }, 'the approver\'s queue');
  assert.deepEqual(await pin(ADMIN, ['leave']), { total: 6, teams: 1, access_codes: 2, roles: 1, leave_requests: 2 }, 'the leave desk, the admin');
  assert.deepEqual(await pin(GMO, ['leave']), { total: 8, teams: 1, access_codes: 2, roles: 1, leave_requests: 4 }, 'the leave desk, a leave approver');
  assert.deepEqual(await pin(LEAVE_ONLY, ['leave']), { total: 8, teams: 1, access_codes: 2, roles: 1, leave_requests: 4 }, 'and the same for a leave approver alone');
  const db = fakeDb(book()); const w = watch(db);
  await portalApi(db, FIN, 'advReport', { from: '2026-09-30', to: '2026-11-25', approval: 'ALL' }, NOW);
  // Part 206: the amounts are set for each role, so Finance's and an admin's SCREEN report reads the roles' names for the card's role box (one small read, the role column);
  // the helper's lean report above carries no amounts and reads none of it (still five).
  assert.deepEqual({ total: w.total, ...w.reads }, { total: 7, teams: 1, access_codes: 1, roles: 1, settings: 1, advance_requests: 2, staff_registry: 1 }, 'the screen\'s own report: the window, its expiry write, the staff registry for the names it prints, and the roles\' names for the amounts card');
});

/* ---------- the review of #892 (handbook Part 205): the period of a figure, the name of a decision, the first hours of a month, the zone of a routed read,
   the people behind a figure, a kept reading that must not outlive the team or the name it was made for, and a department supervisor who is not cut to her zone ---------- */

// a second access code carrying the SAME NAME as the GMO, over another zone: a decision is stored under the typed name, so the two share it by name alone
const GW = { code: 'GW', name: 'GMO D', role: 'GMO', teams: ['MWANZA A'], tabs: ['advappr', 'leaveappr'] };
const NOW_DEC1 = Date.parse('2026-12-01T01:40:00+03:00');                 // Tuesday 1 December 2026, 01:40 in East Africa: this month is December
const rowsOf = (db, table) => { const n = { rows: 0 }, from = db.from.bind(db);
  db.from = name => { const q = from(name); if (name !== table) return q; const then = q.then.bind(q);
    q.then = (res, rej) => then(r => { n.rows += (r.data || []).length; return res(r); }, rej); return q; };
  return n; };

test('A NAMED MONTH, A YEAR, A WEEK OR YESTERDAY READS NOTHING OF THE DESK (handbook Part 205): the desk is this month\'s figure, and no other period is read as it', () => {
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advance requests were approved in November?'), [], 'a named month: December\'s count was said as this month');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'ni maombi mangapi ya advance yaliyoidhinishwa mwezi wa kumi?'), [], 'a named month, in Swahili (mwezi wa kumi)');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advance requests were approved in 2025?'), [], 'a year');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advance requests were approved this week?'), [], 'this week');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advances were approved yesterday?'), [], 'yesterday');
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'how many leave requests were approved in October?'), [], 'a named month, on the leave desk');
  assert.deepEqual(D.viewsFor(PERSON(LEAVE_ONLY), 'how many leave requests are waiting this week?'), [], 'this week, on the leave desk');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advance requests are waiting this month?'), ['advance'], 'this month is the desk\'s own figure');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'how many advances were approved today?'), ['advance'], 'today is inside this month');
  assert.deepEqual(D.viewsFor(PERSON(GMO), 'mikopo ya advance mingapi imeidhinishwa mwezi huu?'), ['advance'], 'this month, in Swahili');
});

test('THE LEAVE LINE SAYS THAT ITS EXPIRED COUNT IS OF ANY MONTH, as the advance line does (handbook Part 205)', () => {
  const l = D.leaveLines({ on: true, pending: [], recent: [], expired: [{ approval: 'Expired', days: 2, zone: DAR, pid: 'P9' }] }, { month: '2026-11' }).join('\n');
  assert.match(lineOf(l, /^LEAVE REQUESTS/), /expired without a decision \(their start date has passed, any month\) 1\./, 'an expired leave request is of any month, and the line says so');
});

test('A DECISION UNDER THE SAME NAME IS THIS VIEWER\'S ONLY INSIDE HER ZONES, on the screen and in the helper alike (handbook Part 205)', async () => {
  const base = book();
  const db = fakeDb(book({
    access_codes: [...base.access_codes, GW],
    advance_requests: [...base.advance_requests, adv('M1', '2026-11-17T08:00:00Z', 'MWANZA', 'Approved', 75000, { ...SIX, staff_id: 'SID-0009', staff_name: 'STAFF NINE', decided_by: 'GMO D', decided_at: '2026-11-17T09:00:00Z' })],
    leave_requests: [...base.leave_requests, leave('LM1', 'MWANZA', 'Approved', 2, '2026-11-20', { staff_id: 'SID-0009', staff_name: 'STAFF NINE', decided_by: 'GMO D', decided_at: '2026-11-18T09:00:00Z' })],
  }));
  const queue = await portalApi(db, GMO, 'advQueue', {}, NOW);
  assert.ok(!queue.recent.some(r => r.id === 'M1'), 'the screen: a request of another zone, decided under the same name, is not this approver\'s');
  assert.ok(queue.recent.some(r => r.id === 'A3'), 'her own zone\'s decision stays on the screen');
  const leaves = await portalApi(db, GMO, 'leaveQueue', {}, NOW);
  assert.ok(!leaves.recent.some(r => r.id === 'LM1'), 'the leave screen: the same, for the leave desk');
  const t = (await reads(db, PERSON(GMO), ['advance'])).lines.join('\n');
  assert.ok(lineOf(t, /^ADVANCE REQUESTS/).includes('filed this month 5,'), 'the helper counts five requests of her own zone, not six');
  assert.equal(lineOf(t, /^You decided/), 'You decided 3 requests in 2026-11, whenever they were filed.', 'and three of her own decisions: the other zone\'s is not counted');
  assert.ok(!/MWANZA/.test(lineOf(t, /^BY ZONE/)), 'the other zone is not named to her');
});

test('THE FIRST THREE HOURS OF A MONTH ARE EAST AFRICA\'S, on every desk read (handbook Part 205): a request filed or decided at 00:30 on the first is this month\'s', async () => {
  const base = book();
  const db = fakeDb(book({
    advance_requests: [...base.advance_requests,
      adv('X1', '2026-11-30T21:30:00.000Z', DAR, 'Approved', 40000, { staff_id: 'SID-0010', staff_name: 'STAFF TEN', decided_by: 'GMO D', decided_at: '2026-11-30T21:50:00.000Z' }),
      adv('X2', '2026-12-01T22:00:00.000Z', DAR, 'Pending', 50000, { staff_id: 'SID-0011', staff_name: 'STAFF ELEVEN' })],
    leave_requests: [...base.leave_requests,
      leave('LX1', DAR, 'Approved', 1, '2026-12-03', { staff_id: 'SID-0012', staff_name: 'STAFF TWELVE', decided_by: 'GMO D', decided_at: '2026-11-30T21:50:00.000Z' })],
  }));
  const queue = await portalApi(db, GMO, 'advQueue', {}, NOW_DEC1);
  assert.equal(queue.month, '2026-12');
  assert.ok(queue.recent.some(r => r.id === 'X1'), 'the decision of 00:50 on the first is in the queue\'s decided list (a bare date was read in the database\'s own zone)');
  const leaves = await portalApi(db, GMO, 'leaveQueue', {}, NOW_DEC1);
  assert.ok(leaves.recent.some(r => r.id === 'LX1'), 'the leave decision of 00:50 on the first is in the leave queue');
  const report = await portalApi(db, FIN, 'advReport', { approval: 'ALL' }, NOW_DEC1);
  assert.equal(report.from, '2026-12-01');
  assert.ok(report.rows.some(r => r.id === 'X1'), 'the filing of 00:30 on the first is in the report\'s default range');
  assert.ok(!report.rows.some(r => r.id === 'X2'), 'a filing of 01:00 on the second is not in the range to the first (the upper bound is the end of the East Africa day)');
  const t = (await D.readViews(db, PERSON(GMO), ['advance'], NOW_DEC1, fmt)).lines.join('\n');
  assert.equal(lineOf(t, /^You decided/), 'You decided 1 request in 2026-12, whenever they were filed.', 'the helper says the decision is this month\'s');
});

test('A ROUTED READ IS NARROWED TO ITS ZONE AT THE DATABASE: the requests of another zone routed to the same role are not sent (handbook Part 205); an admin is not narrowed', async () => {
  const far = Array.from({ length: 300 }, (_, i) => adv('M' + i, '2026-11-18T08:00:00Z', 'MWANZA', 'Pending', 1000,
    { staff_id: 'SID-M' + String(i).padStart(3, '0'), staff_name: 'STAFF M' + i }));
  const db = fakeDb(book({ advance_requests: [...book().advance_requests, ...far] }));
  const n = rowsOf(db, 'advance_requests');
  const q = await portalApi(db, GMO, 'advQueue', { lean: true }, NOW);
  assert.ok(n.rows < 100, 'the approver\'s desk read ' + n.rows + ' request rows of a book with 300 requests of another zone: they are not sent');
  assert.ok(!q.pending.some(r => r.zone === 'MWANZA'), 'and none of them is on her desk');
  assert.ok(q.pending.some(r => r.zone === DAR), 'her own zone\'s requests are still there');
  const ad = await portalApi(fakeDb(book({ advance_requests: [...book().advance_requests, ...far] })), ADMIN, 'advQueue', { lean: true }, NOW);
  assert.ok(ad.pending.filter(r => r.zone === 'MWANZA').length >= 300, 'the admin\'s desk is every zone: her read is not narrowed');
  // a GMO with the settings tab is an admin by her tabs (isAdminUser), and her role routes the field officers' requests to her: her desk is every zone of them
  const HOLD = { code: 'HOLD', name: 'THE SETTINGS HOLDER', role: 'GMO', teams: ['KONGOWE'], tabs: ADMIN_TABS, allTabs: true };
  const adt = await portalApi(fakeDb(book({ advance_requests: [...book().advance_requests, ...far] })), HOLD, 'advQueue', { lean: true }, NOW);
  assert.ok(adt.pending.filter(r => r.zone === 'MWANZA').length >= 300, 'an admin by her tabs, with a team: her desk is still every zone of the requests routed to her role');
});

test('THE THREE-PEOPLE RULE COUNTS A PERSON UNDER TWO STAFF IDS ONCE, and a name spelt another way is the same person (handbook Part 205)', async () => {
  const P1 = { staff_id: 'SID-P1', staff_name: 'PETER MWAKA' }, P2 = { staff_id: 'SID-P2', staff_name: 'PETER  MWAKA.' }, Q = { staff_id: 'SID-Q1', staff_name: 'QUEEN ONE' }, R = { staff_id: 'SID-R1', staff_name: 'RAYMOND TWO' };
  const pend = (id, who, amount) => adv(id, '2026-11-20T08:00:00Z', DAR, 'Pending', amount, who);
  const two = fakeDb(book({ advance_requests: [pend('P1', P1, 100000), pend('P2', P2, 200000), pend('Q1', Q, 300000)] }));
  const t2 = (await reads(two, PERSON(GMO), ['advance'])).lines.join('\n');
  assert.equal(lineOf(t2, /^Money:/), '', 'two people (Peter under two IDs, and Queen): no money is said: ' + t2);
  D.resetClaudianDataForTests();                                  // the second book is another reading: the kept one of the first is not its answer
  const three = fakeDb(book({ advance_requests: [pend('P1', P1, 100000), pend('P2', P2, 200000), pend('Q1', Q, 300000), pend('R1', R, 400000)] }));
  const t3 = (await reads(three, PERSON(GMO), ['advance'])).lines.join('\n');
  assert.match(lineOf(t3, /^Money:/), /TZS 1,000,000 filed this month/, 'three people (Peter once, Queen, Raymond): the money is said');
});

test('A KEPT DESK READING IS NOT SERVED ACROSS A CHANGE OF THE TEAMS OR OF THE NAME ON THE CODE (handbook Part 205): each change reads again', async () => {
  const db = fakeDb(book());
  const first = (await reads(db, PERSON(GMO), ['advance'])).lines.join('\n');
  assert.match(lineOf(first, /^ADVANCE REQUESTS/), /filed this month 5,/, 'the GMO\'s own zone in November: five requests');
  assert.equal(lineOf(first, /^You decided/), 'You decided 3 requests in 2026-11, whenever they were filed.');
  const renamed = (await reads(db, PERSON({ ...GMO, name: 'GMO DELTA' }), ['advance'])).lines.join('\n');
  assert.equal(lineOf(renamed, /^You decided/), 'You decided none in 2026-11.', 'the same code under another name: the decisions made under the old name are not hers now');
  const moved = (await reads(db, PERSON({ ...GMO, name: 'GMO D', teams: ['MWANZA A'] }), ['advance'])).lines.join('\n');
  assert.match(lineOf(moved, /^ADVANCE REQUESTS/), /filed this month 2,/, 'the same code, moved to another team: the other zone\'s two requests, read again');
});

test('A DEPARTMENT SUPERVISOR IS NOT CUT TO HER ZONE: a request of her department is admitted by the supervisor route whatever its zone (handbook Part 205)', async () => {
  const base = book();
  const db = fakeDb(book({
    access_codes: [...base.access_codes, { code: 'DEPT', name: 'THE CREDIT HEAD', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: ['advappr'] }],
    roles: [...base.roles, { role: 'CREDIT ANALYST', tabs: [], approver_role: 'MANAGEMENT', approver_code: 'DEPT' }],
    advance_requests: [...base.advance_requests,
      { ...adv('CR1', '2026-11-12T08:00:00Z', 'MWANZA', 'Pending', 77000, { staff_id: 'SID-0013', staff_name: 'STAFF THIRTEEN' }), req_role: 'CREDIT ANALYST', req_code: null }],
  }));
  const DEPT = { code: 'DEPT', name: 'THE CREDIT HEAD', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: ['advappr'] };
  const q = await portalApi(db, DEPT, 'advQueue', { lean: true }, NOW);
  assert.ok(q.pending.some(r => r.zone === 'MWANZA' && r.amount === 77000), 'the department\'s request in another zone is on her desk: it is admitted by the supervisor route');
});

test('A DECISION UNDER THE SAME NAME DOES NOT CROSS ZONES EVEN WHERE THE ROLE READ IS NOT NARROWED, a department supervisor\'s (handbook Part 205): the queue and the report', async () => {
  // a GMO who also supervises a department role: her role read is not cut to her zone (the supervisor route admits her department's rows whatever their zone),
  // so a request of another zone reaches her desk by the read, and only the name clause decides it
  const DEPT2 = { code: 'DEPT2', name: 'GMO D', role: 'GMO', teams: ['KONGOWE'], tabs: ['advappr', 'advrep'] };
  const base = book();
  const db = fakeDb(book({
    access_codes: [...base.access_codes, DEPT2],
    roles: [...base.roles, { role: 'CREDIT ANALYST', tabs: [], approver_role: 'MANAGEMENT', approver_code: 'DEPT2' }],
    advance_requests: [...base.advance_requests, adv('M1', '2026-11-17T08:00:00Z', 'MWANZA', 'Approved', 75000, { ...SIX, staff_id: 'SID-0009', staff_name: 'STAFF NINE', decided_by: 'GMO D', decided_at: '2026-11-17T09:00:00Z' })],
  }));
  const queue = await portalApi(db, DEPT2, 'advQueue', {}, NOW);
  assert.ok(!queue.recent.some(r => r.id === 'M1'), 'the queue: a decision of another zone under her name is not hers');
  assert.ok(queue.recent.some(r => r.id === 'A3'), 'her own zone\'s decision stays on the queue');
  const report = await portalApi(db, DEPT2, 'advReport', { approval: 'ALL' }, NOW);
  assert.ok(!report.rows.some(r => r.id === 'M1'), 'the report: the same');
  assert.ok(report.rows.some(r => r.id === 'A3'), 'and her own zone\'s decision is on the report');
});
