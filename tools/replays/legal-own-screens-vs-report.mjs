/* A REPLAY, KEPT: WHAT EACH LAWYER SEES ON HER OWN SCREENS AGAINST WHAT THE ADMIN'S REPORT SHOWS FOR HER (handbook Part 191).

     "Then how comes legal staff are seeing more recovery than what i see from them on my report that has all of them since last week?"
       -- the owner, 2 Dec 2026 (01:25 East Africa time)

   The real portal code (api/_lib/portal-core.js, through portalApi) over the repository's own fake database, on a made-up book of three
   lawyers with one team each: ONE and TWO ring customers of every team, THREE rings nobody. It prints, for the admin, the Legal tab's grand
   recovery card (a row a lawyer), and for each lawyer what her own Legal tab and dashboard say.

   WHAT IT SHOWS (2 Dec 2026): notices recovery is the same on both sides; recovery BY PHONE is not. The report credits a phone recovery to
   the lawyer WHO MADE THE CALL (legalPhoneLines_: the one who spoke longest), whichever team the customer is on; a lawyer's own screens are
   scoped to the TEAMS her code holds (legal_phone_week(from, to, teams)), so they show what EVERY legal phone recovered from her teams'
   customers. THREE, who rings nobody, sees 95,000 where the report gives her 25,000; ONE, who rings the most, sees 70,000 where the report
   gives her 120,000.

   ANSWERED, and BUILT (2 Dec 2026, handbook Part 195): "THREE / 95,000 / 25,000 / Sounds the thing" -- the report is the reference, so a lawyer's own
   screens read the calls SHE made (db/RUN-ME-098's legal_phone_week_by_caller). THE REPLAY NOW PRINTS BOTH STATES: before that file is run (the
   difference above, which is also what a lawyer is shown, with a warning, until it is) and after it (her figure is the report's for her to the
   shilling, and another lawyer's calls are a dash on her screens). It ends with one line a lawyer: do her own grand row, the card's total row and the
   dashboard's Legal card all equal the report's row for her? Before the file: NO for all three (95,000 where the report gives THREE 25,000). After it: yes.

   To run it:   node tools/replays/legal-own-screens-vs-report.mjs
   It reads nothing but the repository and changes nothing. Made-up people only. */
import { fakeDb } from '../../test/fake-db.mjs';
import { LEGAL_PHONE_RPC, LEGAL_PHONE_OWN_RPC } from '../../test/snapshot-totals-rpc.mjs';
process.env.SUPABASE_URL = 'https://test.invalid'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
const { portalApi } = await import('../../api/_lib/portal-core.js');
const NOW = Date.parse('2026-07-24T09:00:00Z'); const TODAY = '2026-07-24';
const R = (day, ref, team, dc, uid, officer, role, secs, ini, cur, rec, extra = {}) => ({ day, ref, team, full_name: 'CUSTOMER ' + ref,
  contact: '0712000' + ref, guarantor_contact: '0755000' + ref, dc, ds: (12 - dc - 1) + '-12', user_id: uid, officer, role, phone: '0712000' + ref, match_type: 'CUSTOMER',
  calls: 1, secs, initial_arrears: ini, current_arrears: cur, recovered: rec, paired: true, stamped_at: day + 'T12:00:00Z', ...extra });
const notice = (id, ref, team, date, arrears) => ({ id, ref, team, full_name: 'CUSTOMER ' + ref, contact: '0712000' + ref, notice_id: 'HMCL/W/' + id,
  notice_date: date, arrears_at_notice: arrears, created_at: date + 'T05:00:00Z' });
const paid = (ref, since, pid, day, amount) => ({ ref, since, payment_id: pid, paid_at: day, amount });
/* THE BOOK. Three lawyers with a team each, as the live book probably has: ONE holds KONGOWE, TWO holds MBAGALA, THREE holds TANDIKA.
   Only ONE and TWO ring (the owner's look of 24 Nov: two legal phones do the ringing); they ring customers of every team.
   Notices: one customer on each team, each paid this week.
   Calls (customers with NO notice, D.C 2+): ONE spoke to 801 (KONGOWE, her own team) 30,000; ONE spoke to 802 (TANDIKA, THREE's team) 50,000;
     TWO spoke to 803 (TANDIKA, THREE's team) 20,000; TWO spoke to 804 (MBAGALA, her own) 10,000.
   A noticed customer phoned: ONE spoke to 103 (TANDIKA, noticed) the day he paid 25,000 (the same shilling as the ledger's). */
const tables = () => ({
  teams: [{ team: 'KONGOWE', team_code: 'KON1' }, { team: 'MBAGALA', team_code: 'MBA1' }, { team: 'TANDIKA', team_code: 'TAN1' }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  access_codes: [
    { code: 'L1', name: 'WAKILI ONE', role: 'LEGAL', teams: ['KONGOWE'], tabs: [] },
    { code: 'L2', name: 'WAKILI TWO', role: 'LEGAL', teams: ['MBAGALA'], tabs: [] },
    { code: 'L3', name: 'WAKILI THREE', role: 'LEGAL', teams: ['TANDIKA'], tabs: [] },
  ],
  demand_notices: [notice('n1', '101', 'KONGOWE', '2026-07-10', 100000), notice('n2', '102', 'MBAGALA', '2026-07-10', 100000), notice('n3', '103', 'TANDIKA', '2026-07-10', 100000)],
  notice_payment_ledger: [paid('101', '2026-07-10', 'p1', '2026-07-21', 40000), paid('102', '2026-07-10', 'p2', '2026-07-22', 15000), paid('103', '2026-07-10', 'p3', '2026-07-23', 25000)],
  legal_phone_recovery: [
    R('2026-07-21', '801', 'KONGOWE', 3, 'u1', 'WAKILI ONE', 'LEGAL', 120, 90000, 60000, 30000),
    R('2026-07-21', '802', 'TANDIKA', 3, 'u1', 'WAKILI ONE', 'LEGAL', 120, 80000, 30000, 50000),
    R('2026-07-22', '803', 'TANDIKA', 2, 'u2', 'WAKILI TWO', 'LEGAL', 90, 60000, 40000, 20000),
    R('2026-07-22', '804', 'MBAGALA', 2, 'u2', 'WAKILI TWO', 'LEGAL', 90, 50000, 40000, 10000),
    R('2026-07-23', '103', 'TANDIKA', 4, 'u1', 'WAKILI ONE', 'LEGAL', 200, 75000, 50000, 25000),
  ],
  legal_phone_days: [{ day: '2026-07-21', stamped_at: '2026-07-22T01:00:00Z' }, { day: '2026-07-22', stamped_at: '2026-07-23T01:00:00Z' }, { day: '2026-07-23', stamped_at: '2026-07-24T01:00:00Z' }],
});
const NP = { notice_payments: (store, args) => args.p_refs.map((ref, i) => ({ ref, since: args.p_dates[i], paid: 0, n: 0, last_paid: null, n_phone: 0 })), fold_notice_payments: () => 0 };
const db = (own = false) => fakeDb(tables(), { rpc: { ...NP, ...LEGAL_PHONE_RPC, ...(own ? LEGAL_PHONE_OWN_RPC : {}) } });
const TABS = ['legal', 'dashboard', 'present'];
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
const who = { ONE: { code: 'L1', name: 'WAKILI ONE', role: 'LEGAL', teams: ['KONGOWE'], tabs: TABS }, TWO: { code: 'L2', name: 'WAKILI TWO', role: 'LEGAL', teams: ['MBAGALA'], tabs: TABS },
  THREE: { code: 'L3', name: 'WAKILI THREE', role: 'LEGAL', teams: ['TANDIKA'], tabs: TABS } };
const m = n => n == null ? '-' : Math.round(n).toLocaleString('en-US');
const w = console.warn; console.warn = () => {};
const adminTab = await portalApi(db(), ADMIN, 'demandNotices', {}, NOW);
const g = adminTab.legal.grand;
console.log('THE ADMIN (the report with all of them): the grand recovery card, this week');
for (const r of g.rows) console.log('  ' + r.officer.padEnd(14) + ' notices ' + m(r.nRec).padStart(8) + '   calls ' + m(r.cRec).padStart(8) + '   GRAND ' + m(r.recovered).padStart(8));
console.log('  ' + 'TOTAL'.padEnd(14) + ' notices ' + m(g.total.nRec).padStart(8) + '   calls ' + m(g.total.cRec).padStart(8) + '   GRAND ' + m(g.total.recovered).padStart(8) + '   (left out as counted under notices: ' + m(g.overlap.recovered) + ')');
const verdict = [];
for (const own of [false, true]) {
  console.log('\n=================== ' + (own ? 'AFTER db/RUN-ME-098: a lawyer reads the calls SHE made' : 'BEFORE db/RUN-ME-098: a lawyer reads every legal phone\'s calls to HER teams\' customers') + ' ===================');
  for (const k of Object.keys(who)) {
    const u = who[k];
    const tab = await portalApi(db(own), u, 'demandNotices', {}, NOW);
    const L = tab.legal, gg = L.grand, mine = gg.rows.find(r => r.officer === u.name);
    let dash = null; try { dash = await portalApi(db(own), u, 'dashboardFull', {}, NOW); } catch (e) { dash = { err: String(e.message || e) }; }
    const row = g.rows.find(r => r.officer === u.name);
    console.log('\n' + u.name + ' (holds ' + u.teams.join(', ') + '), on her OWN screens:');
    console.log('  Legal tab, card "Recovered this week" (notices)      : ' + m(L.recovered));
    console.log('  Legal tab, card "Recovery by phone" (this week)      : ' + m(L.phone && L.phone.recovered) + (L.phone && L.phone.own ? '   [her own calls]' : L.phone && L.phone.ownMissing ? '   [WARNING shown: the old reading]' : ''));
    console.log('  Legal tab, the two cards read together                : ' + m(L.recovered + (L.phone ? L.phone.recovered : 0)));
    console.log('  Legal tab, grand card, rows she sees                 : ' + gg.rows.map(r => r.officer + ' ' + m(r.recovered) + ' (notices ' + m(r.nRec) + ', calls ' + m(r.cRec) + ')').join(' | '));
    console.log('  Legal tab, grand card, TOTAL row                      : ' + m(gg.total.recovered) + ' (notices ' + m(gg.total.nRec) + ', calls ' + m(gg.total.cRec) + ')');
    console.log('  Dashboard, Legal recovery card (notices + calls)      : ' + (dash && dash.legal ? m(dash.legal.grand && dash.legal.grand.total ? dash.legal.grand.total.recovered : null) + ' (card recovered ' + m(dash.legal.recovered) + ')' : String(dash && dash.err)));
    console.log('  >> the ADMIN\'s report shows for her                   : ' + m(row && row.recovered) + ' (notices ' + m(row && row.nRec) + ', calls ' + m(row && row.cRec) + ')');
    // her own row, her TOTAL row (what the card prints big) and the dashboard's Legal card are all asked to equal the report's row for her
    const dashTotal = dash && dash.legal && dash.legal.grand && dash.legal.grand.total ? dash.legal.grand.total.recovered : null;
    const same = !!mine && !!row && mine.recovered === row.recovered && mine.cRec === row.cRec && mine.nRec === row.nRec && gg.total.recovered === row.recovered && dashTotal === row.recovered;
    verdict.push([own, u.name, same]);
    console.log('  >> her own grand row, its total and the dashboard\'s card ' + (same ? 'ALL EQUAL' : 'DO NOT ALL EQUAL') + ' the report\'s row for her');
  }
}
console.log('\nSUMMARY: before the file ' + verdict.filter(v => !v[0]).map(v => v[1] + ' ' + (v[2] ? 'equal' : 'DIFFERENT')).join(', ') + '; after it ' + verdict.filter(v => v[0]).map(v => v[1] + ' ' + (v[2] ? 'equal' : 'DIFFERENT')).join(', '));
console.warn = w;
