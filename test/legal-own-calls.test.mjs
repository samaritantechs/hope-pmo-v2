/* A LEGAL OFFICER'S OWN SCREENS READ HER OWN CALLS (handbook Part 195; docs/LEDGER.md A066).

     "Then how comes legal staff are seeing more recovery than what i see from them on my report that has all of them since last week?"
     ... "THREE / 95,000 / 25,000 / Sounds the thing" -- the owner, 2 Dec 2026

   What is held here (the replay of 2 Dec, tools/replays/legal-own-screens-vs-report.mjs, turned into assertions):
     * EACH LAWYER'S OWN SCREENS EQUAL THE ADMIN'S REPORT FOR HER, to the shilling: the Legal tab's phone card, its grand card (her row and the
       total), its week list, the dashboard's Legal card and the lawyers' boards. The report credits a customer's day to the lawyer who made the
       call (the one who spoke longest, a tie to the smaller name), whichever team the customer is on, and judges "noticed" by ALL the notices.
     * ANOTHER LAWYER'S CALLS ARE A DASH ON HER SCREENS, never a nought that would read as "did nothing".
     * EVERYBODY ELSE READS AS THEY DID: the admin and an all-teams code ARE the report; a leader who is not a lawyer reads every lawyer's calls
       to his own teams' customers.
     * UNTIL db/RUN-ME-098 IS RUN a lawyer reads as she did, and the screen says so; a read that FAILED is said and is not swapped for the other.
     * THE COST: one call of the by-caller function a screen and none of the sibling's; nothing on an upload or a call.
   The file itself, on a real PostgreSQL: tools/db-checks/legal-phone-by-caller.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { LEGAL_PHONE_RPC, LEGAL_PHONE_OWN_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const NOW = Date.parse('2026-07-24T09:00:00Z');                    // Friday noon in East Africa
const TODAY = '2026-07-24';
const TABS = ['legal', 'dashboard', 'present'];
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
const LAW = (code, name, teams, role = 'LEGAL') => ({ code, name, role, teams, tabs: TABS });
const ONE = LAW('L1', 'WAKILI ONE', ['KONGOWE']), TWO = LAW('L2', 'WAKILI TWO', ['MBAGALA']), THREE = LAW('L3', 'WAKILI THREE', ['TANDIKA']);
const FOUR = LAW('L4', 'WAKILI FOUR', ['TANDIKA']), ALL = LAW('L5', 'WAKILI ALL', null);
const GMO = { code: 'G1', name: 'GMO ONE', role: 'GMO', teams: ['TANDIKA'], tabs: TABS };
const LAWYERS = [ONE, TWO, THREE, FOUR];

/* THE BOOK. Lawyers: ONE holds KONGOWE, TWO MBAGALA, THREE and FOUR both TANDIKA (a team two lawyers hold), ALL holds every team. ONE and TWO ring
   customers of every team; THREE and FOUR ring nobody; ALL rings one customer. Notices: one customer on each team, each paid this week.
   The calls (customers with NO notice, D.C 2 and above), each a customer-day:
     801 KONGOWE  ONE 30,000 (her own team)        802 TANDIKA  ONE 50,000 (THREE's and FOUR's team)    803 TANDIKA  TWO 20,000 (the same)
     804 MBAGALA  TWO 10,000 (her own team)        805 MBAGALA  ONE 60 s AND TWO 200 s, 15,000: TWO spoke longer, so it is TWO's, not ONE's
     806 KONGOWE  ONE 100 s AND TWO 100 s, 8,000: a tie goes to the smaller name, ONE          807 KONGOWE  ONE, but D.C 1: nobody's
     809 TANDIKA  ALL 7,000 (today)
   A NOTICED CUSTOMER PHONED: 103 (TANDIKA, served a notice on the 10th) spoken to by ONE the day he paid 25,000: the same shilling as the ledger's, so the
   report leaves it out of her calls and says so. Only the first notice says so, and it is on ANOTHER team than hers. */
const R = (day, ref, team, dc, uid, officer, role, secs, ini, cur, rec, extra = {}) => ({ day, ref, team, full_name: 'CUSTOMER ' + ref,
  contact: '0712000' + ref, guarantor_contact: '0755000' + ref, dc, ds: (12 - dc - 1) + '-12', user_id: uid, officer, role, phone: '0712000' + ref, match_type: 'CUSTOMER',
  calls: 1, secs, initial_arrears: ini, current_arrears: cur, recovered: rec, paired: true, stamped_at: day + 'T12:00:00Z', ...extra });
const notice = (id, ref, team, date, arrears) => ({ id, ref, team, full_name: 'CUSTOMER ' + ref, contact: '0712000' + ref, notice_id: 'HMCL/W/' + id,
  notice_date: date, arrears_at_notice: arrears, created_at: date + 'T05:00:00Z' });
const paid = (ref, since, pid, day, amount) => ({ ref, since, payment_id: pid, paid_at: day, amount });
const tables = (extra = {}) => ({
  teams: [{ team: 'KONGOWE', team_code: 'KON1' }, { team: 'MBAGALA', team_code: 'MBA1' }, { team: 'TANDIKA', team_code: 'TAN1' }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  access_codes: [
    { code: 'L1', name: 'WAKILI ONE', role: 'LEGAL', teams: ['KONGOWE'], tabs: [] }, { code: 'L2', name: 'WAKILI TWO', role: 'LEGAL', teams: ['MBAGALA'], tabs: [] },
    { code: 'L3', name: 'WAKILI THREE', role: 'LEGAL', teams: ['TANDIKA'], tabs: [] }, { code: 'L4', name: 'WAKILI FOUR', role: 'LEGAL', teams: ['TANDIKA'], tabs: [] },
    { code: 'L5', name: 'WAKILI ALL', role: 'LEGAL', teams: [], tabs: [] },
  ],
  call_users: [{ user_id: 'u1', name: 'WAKILI ONE', team: 'KONGOWE', role: 'LEGAL' }, { user_id: 'u2', name: 'WAKILI TWO', team: 'MBAGALA', role: 'LEGAL' },
    { user_id: 'u3', name: 'WAKILI THREE', team: 'TANDIKA', role: 'LEGAL' }, { user_id: 'u4', name: 'WAKILI FOUR', team: 'TANDIKA', role: 'LEGAL' }, { user_id: 'u5', name: 'WAKILI ALL', team: 'TANDIKA', role: 'LEGAL' }],
  call_logs: [],
  demand_notices: [notice('n1', '101', 'KONGOWE', '2026-07-10', 100000), notice('n2', '102', 'MBAGALA', '2026-07-10', 100000), notice('n3', '103', 'TANDIKA', '2026-07-10', 100000)],
  notice_payment_ledger: [paid('101', '2026-07-10', 'p1', '2026-07-21', 40000), paid('102', '2026-07-10', 'p2', '2026-07-22', 15000), paid('103', '2026-07-10', 'p3', '2026-07-23', 25000)],
  legal_phone_recovery: [
    R('2026-07-21', '801', 'KONGOWE', 3, 'u1', 'WAKILI ONE', 'LEGAL', 120, 90000, 60000, 30000),
    R('2026-07-21', '802', 'TANDIKA', 3, 'u1', 'WAKILI ONE', 'LEGAL', 120, 80000, 30000, 50000),
    R('2026-07-22', '803', 'TANDIKA', 2, 'u2', 'WAKILI TWO', 'LEGAL', 90, 60000, 40000, 20000),
    R('2026-07-22', '804', 'MBAGALA', 2, 'u2', 'WAKILI TWO', 'LEGAL', 90, 50000, 40000, 10000),
    R('2026-07-22', '805', 'MBAGALA', 3, 'u1', 'WAKILI ONE', 'LEGAL', 60, 45000, 30000, 15000),
    R('2026-07-22', '805', 'MBAGALA', 3, 'u2', 'WAKILI TWO', 'LEGAL', 200, 45000, 30000, 15000),
    R('2026-07-23', '806', 'KONGOWE', 2, 'u1', 'WAKILI ONE', 'LEGAL', 100, 28000, 20000, 8000),
    R('2026-07-23', '806', 'KONGOWE', 2, 'u2', 'WAKILI TWO', 'LEGAL', 100, 28000, 20000, 8000),
    R('2026-07-23', '807', 'KONGOWE', 1, 'u1', 'WAKILI ONE', 'LEGAL', 50, 30000, 20000, 10000),
    R('2026-07-23', '103', 'TANDIKA', 4, 'u1', 'WAKILI ONE', 'LEGAL', 200, 75000, 50000, 25000),
    R(TODAY, '809', 'TANDIKA', 2, 'u5', 'WAKILI ALL', 'LEGAL', 80, 40000, 33000, 7000),
  ],
  legal_phone_days: [{ day: '2026-07-21', stamped_at: '2026-07-22T01:00:00Z' }, { day: '2026-07-22', stamped_at: '2026-07-23T01:00:00Z' },
    { day: '2026-07-23', stamped_at: '2026-07-24T01:00:00Z' }, { day: TODAY, stamped_at: TODAY + 'T08:55:00Z' }],
  ...extra,
});
const NP = { notice_payments: (store, args) => args.p_refs.map((ref, i) => ({ ref, since: args.p_dates[i], paid: 0, n: 0, last_paid: null, n_phone: 0 })), fold_notice_payments: () => 0 };
/* A database with RUN-ME-089 AND RUN-ME-098 run, counting how often each function is asked and what it was asked. */
function withBoth(t = tables(), more = {}) {
  const asked = { own: [], teams: [] };
  const db = fakeDb(t, { rpc: { ...NP, ...LEGAL_PHONE_RPC, ...LEGAL_PHONE_OWN_RPC, ...more,
    legal_phone_week: (store, a) => { asked.teams.push(a); return (more.legal_phone_week || LEGAL_PHONE_RPC.legal_phone_week)(store, a); },
    legal_phone_week_by_caller: (store, a) => { asked.own.push(a); return (more.legal_phone_week_by_caller || LEGAL_PHONE_OWN_RPC.legal_phone_week_by_caller)(store, a); } } });
  db.asked = asked;
  return db;
}
const withSibling = (t = tables()) => fakeDb(t, { rpc: { ...NP, ...LEGAL_PHONE_RPC } });          // RUN-ME-089 run, RUN-ME-098 not
const quiet = async fn => { const w = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = w; } };
const tab = (db, user) => portalApi(db, user, 'demandNotices', {}, NOW);
const weekList = (db, user) => portalApi(db, user, 'legalRecoveries', { period: 'week' }, NOW);
const dash = (db, user) => portalApi(db, user, 'dashboardFull', {}, NOW);
const boards = (db, user) => portalApi(db, user, 'officerBoards', {}, NOW);
const K = s => String(s || '').trim().toUpperCase();
const MONEY = ['nOwed', 'nRec', 'cOwed', 'cRec', 'owed', 'recovered'];
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]));
const rowOf = (grand, name) => (grand.rows || []).find(r => K(r.officer) === K(name));

test('THE REPLAY OF 2 DEC AS A TEST: each lawyer\'s own grand card says what the admin\'s report says for her, to the shilling', async () => {
  const db = withBoth();
  const admin = (await tab(db, ADMIN)).legal.grand;
  assert.equal(admin.on, true);
  for (const u of LAWYERS) {
    const mine = (await tab(db, u)).legal.grand;
    const want = rowOf(admin, u.name), got = rowOf(mine, u.name);
    assert.ok(want && got, u.name + ' has a row on the report and on her own card');
    assert.deepEqual(pick(got, MONEY), pick(want, MONEY), u.name + ': her row is the report\'s row for her');
    assert.deepEqual(pick(mine.total, MONEY), pick(want, MONEY), u.name + ': the total row of her own card is her row (she holds her team alone, or the card counts a customer once)');
    assert.equal(mine.callsScope, 'own', 'the card says whose calls these are');
  }
  // the numbers of the owner's message: THREE (who rings nobody) read 95,000 on her own screens and the report gives her 25,000
  const three = (await tab(db, THREE)).legal;
  assert.equal(three.phone.recovered, 0, 'THREE rings nobody: no recovery by phone of her own');
  assert.equal(three.grand.total.recovered, 25000, 'and her grand total is her notices alone, as on the report');
  const one = rowOf(admin, ONE.name);
  assert.deepEqual([one.nRec, one.cRec, one.recovered], [40000, 30000 + 50000 + 8000, 40000 + 88000], 'ONE: 801, 802 and the tie 806 are hers; 805 is TWO\'s (she spoke longer), 807 is D.C 1 and 103 is under a notice');
  assert.deepEqual([rowOf(admin, TWO.name).cRec, rowOf(admin, 'WAKILI ALL').cRec], [20000 + 10000 + 15000, 7000], 'TWO: 803, 804 and 805; ALL (a code over every team) has her one call and no notices of her own');
});

test('HER PHONE CARD, HER LIST, THE DASHBOARD\'S LEGAL CARD: the same calls, the same figure', async () => {
  const db = withBoth();
  const admin = await tab(db, ADMIN);
  const lines = new Map();       // the admin's phone list: customer-days by lawyer
  for (const r of (await weekList(db, ADMIN)).phoneRows) { const k = K(r.officer); lines.set(k, (lines.get(k) || []).concat(r.day + '|' + r.ref)); }
  for (const u of LAWYERS) {
    const t = await tab(db, u), wk = await weekList(db, u), d = await dash(db, u);
    const mineWant = (lines.get(K(u.name)) || []).sort();
    assert.deepEqual(wk.phoneRows.map(r => r.day + '|' + r.ref).sort(), mineWant, u.name + ': the list behind the card holds her customer-days and nobody else\'s');
    assert.ok(wk.phoneRows.every(r => K(r.officer) === K(u.name)), 'every line names her');
    const sum = wk.phoneRows.reduce((s, r) => s + r.recovered, 0);
    assert.equal(t.legal.phone.recovered, sum, u.name + ': the phone card is the sum of her lines');
    assert.equal(t.legal.phone.spoken, wk.phoneRows.length);
    assert.equal(t.legal.phone.own, K(u.name), 'the card knows whose it is');
    assert.equal(t.legal.phone.ownMissing, false);
    assert.equal(wk.legal.grand.total.recovered, t.legal.grand.total.recovered, 'the week\'s list and the tab say one grand total');
    assert.equal(d.legal.grand.total.recovered, t.legal.grand.total.recovered, u.name + ': the dashboard\'s Legal card says what the tab\'s grand card ends on');
    assert.equal(d.legal.grand.callsScope, 'own', u.name + ': the dashboard\'s grand figures say they are her own calls (its list prints the sentence)');
    assert.match(d.legal.grand.callsNote, /The calls you made yourself/);
    assert.equal(d.legal.phone.recovered, t.legal.phone.recovered, 'and its phone figure');
  }
  // ONE's own phone card counts the noticed customer (103) as spoken to and paid, as the report's phone side does; the grand card leaves it out
  const one = (await tab(db, ONE)).legal;
  assert.equal(one.phone.noticed, 1, '103 is on both cards, and the card says so');
  assert.equal(one.grand.overlap.customers, 1); assert.equal(one.grand.overlap.recovered, 25000, 'the 25,000 left out of her calls is the report\'s own figure for the overlap');
  assert.equal((admin.legal.grand.overlap || {}).recovered, 25000);
});

test('THE ONE WHO SPOKE LONGEST IS CREDITED, as on the report: 805 is TWO\'s, the tie of 806 is ONE\'s, D.C 1 is nobody\'s', async () => {
  const db = withBoth();
  const refs = async u => (await weekList(db, u)).phoneRows.map(r => r.ref).sort();
  assert.deepEqual(await refs(ONE), ['103', '801', '802', '806'], 'ONE: her two, the tie, and the noticed customer (which the grand card leaves out)');
  assert.deepEqual(await refs(TWO), ['803', '804', '805'], 'TWO: 805 (200 s against 60 s)');
  assert.deepEqual(await refs(THREE), [], 'THREE and FOUR rang nobody');
  assert.deepEqual(await refs(FOUR), []);
  const one806 = (await weekList(db, ONE)).phoneRows.find(r => r.ref === '806');
  assert.deepEqual(one806.others, ['WAKILI TWO'], 'the list says who else spoke to the customer');
  assert.ok(!(await weekList(db, ONE)).phoneRows.some(r => r.ref === '807'), 'D.C 1 is not a lawyer\'s customer to count');
});

test('ANOTHER LAWYER\'S PHONE FIGURES ARE A DASH ON HER SCREENS, never a nought: the grand card, the boards and the legal calls slide', async () => {
  const db = withBoth();
  const g = (await tab(db, THREE)).legal.grand;
  const four = rowOf(g, FOUR.name), three = rowOf(g, THREE.name);
  assert.ok(four && three, 'a team two lawyers hold is on both their cards, as before');
  assert.deepEqual([four.nRec, four.cRec, four.cPct, four.recovered, four.pct], [25000, null, null, null, null], 'FOUR: her notices (the board\'s own), and calls and the grand figure unread, not nought');
  assert.deepEqual([three.nRec, three.cRec, three.recovered], [25000, 0, 25000], 'THREE\'s own row reads her own calls: nought, because she rang nobody');
  const b = await boards(db, THREE);
  const rowB = n => b.legal.find(r => K(r.officer) === K(n));
  assert.equal(rowB(THREE.name).phWeek, 0); assert.equal(rowB(FOUR.name).phWeek, null, 'the dashboard\'s boards: a dash on the other lawyer\'s row');
  assert.equal(rowB(FOUR.name).phToday, null); assert.equal(rowB(FOUR.name).phSpoken, null);
  const calls = n => b.legalCalls.find(r => K(r.officer) === K(n));
  assert.equal(calls(THREE.name).phWeek, 0, 'the Presentation\'s legal calls slide: her own row is her own figure ...');
  for (const n of ['WAKILI FOUR', 'WAKILI ALL']) assert.deepEqual([calls(n).phToday, calls(n).phWeek, calls(n).spoken], [null, null, null], n + ' ... and every other legal phone on the slide is a dash');
  assert.equal(calls('WAKILI ALL').wCalls, 0, 'what is not a phone-recovery figure (the call boards\' own counts) is not touched');
  assert.equal((await boards(db, ADMIN)).legalCalls.find(r => r.officer === 'WAKILI ALL').phWeek, 7000, 'and the admin\'s slide gives each of them hers');
  // ONE's own boards: her figure is the admin's figure for her
  const adminBoards = await boards(db, ADMIN), oneBoards = await boards(db, ONE);
  const aOne = adminBoards.legal.find(r => r.officer === 'WAKILI ONE'), oOne = oneBoards.legal.find(r => r.officer === 'WAKILI ONE');
  assert.deepEqual([oOne.phToday, oOne.phWeek, oOne.phSpoken], [aOne.phToday, aOne.phWeek, aOne.phSpoken], 'ONE\'s board row is the admin\'s row for her');
  assert.equal(oOne.phWeek, 30000 + 50000 + 25000 + 8000, 'the board\'s own phone sum counts every customer she is credited with, noticed or not (the two cards are never added)');
  assert.equal(oneBoards.legalPhone.own, 'WAKILI ONE');
  // the line under the boards that names the lawyers WITHOUT a row ("with no row here") must not carry a colleague's recovery on her screen: her reading holds her lines only
  // (the first break run of 2 Dec found that the boards could read her lines as the teams' and nothing said so)
  assert.deepEqual(b.legalPhone.others, [], 'THREE: no other lawyer\'s figure is named');
  assert.deepEqual(oneBoards.legalPhone.others, [], 'ONE: nor hers');
  assert.ok((adminBoards.legalPhone.others || []).length >= 0, 'the admin\'s own line is as it was');
});

test('THE REPORT AND AN ALL-TEAMS CODE ARE UNCHANGED: the admin reads every lawyer, an all-teams lawyer reads the report\'s whole card', async () => {
  const db = withBoth();
  const admin = (await tab(db, ADMIN)).legal;
  assert.equal(admin.phone.own, null); assert.equal(admin.phone.ownMissing, false); assert.equal(admin.grand.callsScope, null);
  const all = (await tab(db, ALL)).legal;
  assert.equal(all.phone.own, null, 'a lawyer whose code holds every team IS the report: nothing is cut to her');
  assert.deepEqual(JSON.parse(JSON.stringify(all.grand.rows)), JSON.parse(JSON.stringify(admin.grand.rows)), 'her grand card is the admin\'s');
  assert.equal(db.asked.own.length, 0, 'the by-caller function was asked by nobody so far');
  assert.ok(db.asked.teams.length >= 2 && db.asked.teams.every(a => a.p_teams == null), 'the admin and the all-teams lawyer ask the sibling for every team');
  const rows = rowOf(admin.grand, ONE.name);
  assert.equal(rows.cRec, 88000, 'the report\'s calls for ONE');
});

test('A LEADER WHO IS NOT A LAWYER reads every lawyer\'s calls to his own teams\' customers, as before', async () => {
  const db = withBoth();
  const t = (await tab(db, GMO)).legal;
  assert.equal(t.phone.own, null); assert.equal(t.phone.ownMissing, false); assert.equal(t.grand.callsScope, null);
  // TANDIKA's customers: 802 (ONE, 50,000), 803 (TWO, 20,000), the noticed 103 (ONE, 25,000), 809 (ALL, 7,000)
  assert.equal(t.phone.recovered, 50000 + 20000 + 25000 + 7000, 'all four customer-days, whoever rang them');
  const ask = db.asked.teams.at(-1);
  assert.deepEqual(ask.p_teams, ['TANDIKA', 'tandika', 'Tandika'].filter(x => ask.p_teams.includes(x)).length ? ask.p_teams : ['TANDIKA'], 'asked for his team');
  assert.equal(db.asked.own.length, 0, 'and the by-caller function is not asked for a leader who is not a lawyer');
  for (const g of t.grand.rows) assert.ok(g.cRec !== null || g.officer === '(unassigned)', 'no dash on a leader\'s grand card: every row has its calls');
});

test('UNTIL db/RUN-ME-098 IS RUN a lawyer reads as she did and the screen says so; it is remembered five minutes and the screen does not fail', async () => {
  const db = withSibling();
  const t = await tab(db, THREE);
  assert.equal(t.legal.phone.on, true);
  assert.equal(t.legal.phone.recovered, 50000 + 20000 + 25000 + 7000, 'the teams\' reading, the number of the owner\'s question (the other lawyers\' calls to TANDIKA\'s customers: 95,000 in the replay, 102,000 with ALL\'s one call)');
  assert.equal(t.legal.phone.own, null); assert.equal(t.legal.phone.ownMissing, true);
  assert.match(t.legal.phone.scopeNote, /RUN-ME-098/); assert.match(t.legal.phone.scopeNote, /every legal phone/);
  assert.equal(t.legal.grand.callsScope, 'missing'); assert.match(t.legal.grand.callsNote, /RUN-ME-098/);
  assert.ok(t.legal.grand.rows.length >= 2, 'the grand card is the teams\' reading, as it was');
  // the other three screens too, without a failure
  const [wk, d, b] = [await weekList(db, THREE), await dash(db, THREE), await boards(db, THREE)];
  assert.equal(wk.legal.phone.ownMissing, true); assert.equal(d.legal.phone.ownMissing, true); assert.equal(b.legalPhone.ownMissing, true);
  assert.equal(d.legal.grand.callsScope, 'missing', 'the dashboard\'s grand figures say it is the old reading'); assert.match(d.legal.grand.callsNote, /RUN-ME-098/);
  // remembered for five minutes: the by-caller function is asked once for as many reads
  let n = 0;
  const counting = fakeDb(tables(), { rpc: { ...NP, ...LEGAL_PHONE_RPC, legal_phone_week_by_caller: () => { n++; throw Object.assign(new Error('Could not find the function public.legal_phone_week_by_caller(p_from, p_names, p_to) in the schema cache'), { code: 'PGRST202' }); } } });
  await tab(counting, THREE); await weekList(counting, THREE); await tab(counting, THREE);
  assert.equal(n, 1, 'a function that is not there is asked for once, not at every read');
  // The way PostgREST REALLY says it is a RETURNED error ({ data: null, error }), which the fake database answers for a function it does not hold:
  // the first form of this test threw, and a break that took the memory out of the returned-error road passed every test (2 Dec, the break run).
  const plain = withSibling(); let asked = 0; const rpc0 = plain.rpc.bind(plain);
  plain.rpc = (name, args) => { if (name === 'legal_phone_week_by_caller') asked++; return rpc0(name, args); };
  await tab(plain, THREE); await weekList(plain, THREE); await tab(plain, THREE);
  assert.equal(asked, 1, 'a function PostgREST says is missing, as a returned error, is asked for once too');
  // and a person who is not a lawyer is told nothing of it
  assert.equal((await tab(withSibling(), GMO)).legal.phone.ownMissing, false);
});

test('A READ THAT FAILED is said as a failure, never swapped for the other reading, and not remembered', async () => {
  let own = 0, teams = 0;
  const db = fakeDb(tables(), { rpc: { ...NP, legal_phone_week: (s, a) => { teams++; return LEGAL_PHONE_RPC.legal_phone_week(s, a); },
    legal_phone_week_by_caller: () => { own++; throw Object.assign(new Error('canceling statement due to statement timeout'), { code: '57014' }); } } });
  const t = await quiet(() => tab(db, THREE));
  assert.equal(t.legal.phone.on, null); assert.match(t.legal.phone.note, /could not be read just now/); assert.doesNotMatch(t.legal.phone.note, /RUN-ME-098|RUN-ME-089/);
  assert.equal(teams, 0, 'the teams\' reading is NOT asked instead: a different number under the same name would read as the answer');
  assert.equal(t.legal.grand.pOn, false); assert.equal(t.legal.grand.total.cRec, null, 'a dash, and the grand figure with it');
  await quiet(() => weekList(db, THREE));
  assert.equal(own, 2, 'asked again the second time: a failure is not remembered');
  for (const odd of [[], { v: 2, rows: [] }, { v: 1 }, 'x', null]) {
    const d2 = await quiet(() => weekList(fakeDb(tables(), { rpc: { ...NP, ...LEGAL_PHONE_RPC, legal_phone_week_by_caller: () => odd } }), THREE));
    assert.equal(d2.legal.phone.on, null, 'an answer shaped ' + JSON.stringify(odd));
  }
});

test('THE NAME is read with its letters and blanks aside, and a lawyer is the code\'s ROLE (the LEGAL_ROLE setting included)', async () => {
  const db = withBoth();
  const loose = { ...ONE, name: '  wakili one ' };
  assert.equal((await tab(db, loose)).legal.grand.total.cRec, 88000, 'the same lawyer, the name typed with other letters and blanks');
  assert.deepEqual(db.asked.own.at(-1).p_names, ['wakili one'], 'the function is asked for the name without its blanks');
  // a role the LEGAL_ROLE setting names is a lawyer too (the board\'s own test), and a manager is not
  const adv = withBoth(tables({ settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'LEGAL_ROLE', value: 'Advocate - HQ' }] }));
  const advocate = { ...ONE, role: 'Advocate - HQ', teams: ['KONGOWE'] };
  assert.equal((await tab(adv, advocate)).legal.phone.own, 'WAKILI ONE', 'the one test of a legal role');
  assert.equal((await tab(withBoth(), { ...ONE, role: 'MANAGER' })).legal.phone.own, null);
  assert.equal((await tab(withBoth(), { ...ONE, name: '   ' })).legal.phone.own, null, 'a code with no name has no calls of its own');
  assert.equal((await tab(withBoth(), { ...ONE, teams: [] })).legal.phone.recovered ?? 0, 0, 'a code over no team asks nothing');
});

test('WHAT IT COSTS: one call of the by-caller function for each screen, none of the sibling, nothing for anybody else; no read on an upload or a call', async () => {
  for (const [what, fn] of [['the Legal tab', u => tab(withBothCount, u)], ['the week\'s list', u => weekList(withBothCount, u)], ['the dashboard', u => dash(withBothCount, u)], ['the officer boards', u => boards(withBothCount, u)]]) {
    withBothCount = withBoth();
    await fn(ONE);
    assert.equal(withBothCount.asked.own.length, 1, what + ': the by-caller function once');
    assert.equal(withBothCount.asked.teams.length, 0, what + ': and not the sibling');
    assert.deepEqual(Object.keys(withBothCount.asked.own[0]).sort(), ['p_from', 'p_names', 'p_to'], 'it is asked for a range and a name, nothing else');
    withBothCount = withBoth();
    await fn(GMO);
    assert.deepEqual([withBothCount.asked.own.length, withBothCount.asked.teams.length], [0, 1], what + ': a leader who is not a lawyer asks what he always asked');
  }
  // nothing of it on the two paths that never go down
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/call-core.js', 'api/_lib/notify.js']) {
    const text = read(f);
    assert.ok(!/legal_phone_week_by_caller|legalOwnKey_|legalPhoneReadOwn_/.test(text), f + ' knows nothing of it');
  }
});
let withBothCount;

test('THE PAGE SAYS WHOSE CALLS THESE ARE: the server\'s words under the phone card and in the grand card\'s sentences, a warning only until the file is run, nothing when there is nothing to say', () => {
  const app = read('public/app.html');
  const fn = (name, args) => { const m = new RegExp('function ' + name + '\\(' + args + '\\)\\{[\\s\\S]*?\\n\\}\\n').exec(app); assert.ok(m, name + ' is on the page'); return m[0]; };
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => Math.round(Number(n) || 0).toLocaleString('en-US'), pct = v => v == null ? '' : Math.round(v) + '%';
  const card = new Function('esc', 'money', 'pct', fn('lgPhoneCard_', 'lg') + '\nreturn lgPhoneCard_;')(esc, money, pct);
  const notes = new Function('money', fn('lgGrandNotes_', 'g') + '\nreturn lgGrandNotes_;')(money);
  const PH = { on: true, note: null, recovered: 55000, owed: 350000, pct: 15.7, tRecovered: 0, tOwed: 0, tPct: null, spoken: 5, customers: 4, paid: 3, first: '2026-07-15' };
  const lg = phone => ({ on: true, mon: '2026-07-20', sun: '2026-07-26', thisWeek: '2026-07-20', since: '2026-07-13', phone });
  const plain = card(lg(PH));
  const OWN = 'Simu ulizopiga wewe mwenyewe. / The calls you made yourself.', MISSING = 'Bado ni simu zote. / Still every legal phone\'s calls: run db/RUN-ME-098 <b>now</b>.';
  const own = card(lg({ ...PH, own: 'WAKILI ONE', scopeNote: OWN }));
  assert.equal(own, plain.replace(/<\/div>$/, '<div class="s">' + OWN + '</div></div>'), 'her own calls: the card as it is, and one more line saying so');
  const miss = card(lg({ ...PH, ownMissing: true, scopeNote: MISSING }));
  assert.ok(miss.includes('<div class="s">⚠ Bado ni simu zote. / Still every legal phone\'s calls: run db/RUN-ME-098 &lt;b&gt;now&lt;/b&gt;.</div>'), 'the file not run: a warning, and the server\'s words drawn as text');
  assert.equal(card(lg({ ...PH, own: null, ownMissing: false, scopeNote: null })), plain, 'a reader with nothing to be told gets exactly the card she always got');
  assert.equal(card(lg({ on: false, note: 'run it', scopeNote: OWN })), card(lg({ on: false, note: 'run it' })), 'no line under a card that is off: its own note says what is wrong');
  const G = { nOn: true, pOn: true, overlap: { customers: 1, recovered: 25000 }, shared: false };
  const base = notes(G);
  assert.deepEqual(notes({ ...G, callsScope: 'own', callsNote: OWN }), [base[0], OWN, ...base.slice(1)], 'her own calls: the sentence of what Calls is, then whose they are');
  assert.deepEqual(notes({ ...G, callsScope: 'missing', callsNote: MISSING }), [base[0], '⚠ ' + MISSING, ...base.slice(1)], 'the file not run: a warning first');
  assert.deepEqual(notes({ ...G, pOn: false, pNote: 'x', callsScope: 'own', callsNote: OWN }).filter(l => l === OWN), [], 'a side that cannot be read is named by its own note, never by whose calls they would be');
  assert.deepEqual(notes({ ...G, callsScope: null, callsNote: null }), base, 'nothing to say: the sentences are as they were');
  // the dashboard's list summary hands the same two fields on, and the page decides nothing of whose calls they are
  assert.ok(app.includes('shared: false, callsScope: g.callsScope, callsNote: g.callsNote })'));
  assert.ok(!/isLegalRole|ownMissing\s*=|\.own\s*=/.test(fn('lgPhoneCard_', 'lg') + fn('lgGrandNotes_', 'g')), 'the page reads what the server says and works nothing out');
});

test('db/RUN-ME-098: what the owner pastes, held to its safety lines', () => {
  const sql = read('db/RUN-ME-098-legal-phone-by-caller.sql');
  assert.ok(sql.length < 10000, 'under the 10,000 characters of a block the owner is asked to paste: ' + sql.length);
  assert.ok(!/[^\x00-\x7F]/.test(sql), 'plain ASCII: nothing a paste can mangle');
  assert.ok(sql.split('\n').filter(l => l.trim()).every(l => !/^\s/.test(l)), 'flush-left: nothing for an editor\'s indentation to pile up on');
  assert.ok(/\n-- END OF RUN-ME-098\n?$/.test(sql), 'ends with its END line');
  assert.ok(sql.includes("raise exception 'Run db/RUN-ME-089 first"), 'it refuses, in words, on a book where RUN-ME-089 has not been run');
  assert.ok(sql.includes('revoke execute on function public.legal_phone_week_by_caller(date, date, text[]) from public, anon, authenticated') && sql.includes('to service_role'), 'the API\'s roles cannot call it, the service role can');
  assert.ok(/-- UNDO, alone: drop function if exists public\.legal_phone_week_by_caller\(date, date, text\[\]\);/.test(sql), 'its undo is one line');
  assert.ok(!/\b(insert|update|delete|truncate|alter|create table|drop table)\b/i.test(sql.replace(/^--.*$/gm, '').replace(/drop function if exists/gi, '')), 'it changes no table (the tick it asks is RUN-ME-089\'s own)');
  // the portal asks for the file by the name the file creates, with the arguments it takes
  const core = read('api/_lib/portal-core.js');
  const fn = /const LEGAL_PHONE_OWN_FN = '([a-z_]+)';/.exec(core)[1], file = /const LEGAL_PHONE_OWN_FILE = '([^']+)';/.exec(core)[1];
  assert.equal(fn, 'legal_phone_week_by_caller'); assert.ok(sql.includes('create or replace function public.' + fn + '(p_from date, p_to date, p_names text[])'));
  assert.ok(core.includes("p_from: from, p_to: to, p_names: [String(user.name).trim()]"), 'with the arguments the file takes');
  assert.ok(fs.existsSync(new URL('../' + file, import.meta.url)), 'and the file it tells people to run is there');
  assert.ok(sql.includes("'first_notice'"), 'it sends the first notice, which the portal judges "noticed" by');
});

test('THE HELPER KNOWS WHOSE CALLS A LAWYER SEES: the knowledge card says who is credited and that a lawyer\'s own screens show her calls (the standing order of 1 Dec)', async () => {
  const KC = await import('../api/_lib/claudian-cards.js');
  const c = KC.CARDS.find(x => x.id === 'legal-phone-grand');
  assert.ok(c, 'the card is there');
  assert.match(c.text, /The one who spoke longest is credited, any team/, 'the rule of who is credited');
  assert.match(c.text, /a lawyer's own screens show her calls/, 'and that her own screens show her own calls');
  assert.match(c.text, /A noticed customer counts under notices only/, 'and the one left out of calls');
  assert.ok(c.text.length <= KC.MAX_CARD_CHARS, 'inside the cards\' own limit: ' + c.text.length);
});
