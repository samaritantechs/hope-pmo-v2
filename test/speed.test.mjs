/* THE SPEED GUARD.
 *
 * "Moving forward everything we do should take speed precaution."
 *
 * A promise to be careful is worth nothing six weeks later. This is the promise written down as
 * something that FAILS: every screen has a budget in round trips, and adding a read that blows
 * it turns `npm test` red before the change can be deployed.
 *
 * ROUND TRIPS ARE THE UNIT. Each one is a separate journey from the web server to the database
 * and back -- 100 to 300 thousandths of a second on a good connection. Rows and megabytes
 * matter too, but they scale with the book; the number of journeys is a property of the CODE,
 * and it is what turned the dashboard into eighty-five seconds of waiting for one idle user.
 *
 * The budgets below are deliberately a little above what each screen costs today, so ordinary
 * work does not trip them. They are a ceiling, not a target. If a change needs more, the
 * question to answer first is "can the database do this instead of me?" -- and if the answer is
 * genuinely no, raise the number here IN THE SAME COMMIT, so the cost is visible in the diff
 * rather than discovered by somebody in the field.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import { SNAPSHOT_TOTALS_RPC, UPLOAD_STATUS_RPC, LOAN_STAGE_RPC, STORAGE_USAGE_RPC, LOAN_TOTALS_RPC, LOAN_MONTH_RPC, EXPDF_RECOVERY_RPC, CALL_BOARD_RPC, LEGAL_PHONE_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { expandHolderData } = await import('../api/_lib/holders.js');
const { HOLDER_DATA } = await import('../api/_lib/annual-holders-data.js');
const { callApi, _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const { loanApi } = await import('../api/_lib/loan-core.js');
const { deviceApi } = await import('../api/_lib/device-core.js');
const { USER_TABS } = await import('../api/_lib/auth.js');
const { fetchAll } = await import('../api/_lib/supabase.js');

const NOW = Date.parse('2026-07-24T09:00:00Z');            // Friday noon EAT
const TEAMS = Array.from({ length: 40 }, (_, i) => 'TEAM' + String(i + 1).padStart(2, '0'));

/** A book big enough that reading it carelessly shows up. Deliberately modest per table --
    this is about the SHAPE of the reads, and a shape that is wrong is wrong at any size. */
function bigBook() {
  const t = {
    teams: TEAMS.map(x => ({ team: x, recovery: 'REC ' + x, expected: 'EXP ' + x })),
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    access_codes: [], roles: [], call_agents: [], call_users: [], call_logs: [],
    repayment_snapshots: [], defaulter_snapshots: [], followup_status: [], followup_comments: [],
    loans: [], received_payments: [], complaints: [], restructures: [], demand_notices: [],
    abnormal_payments: [],
  };
  const day = i => new Date(Date.parse('2026-07-24') - i * 86400000).toISOString().slice(0, 10);
  for (let d = 0; d < 7; d++) {
    for (let i = 0; i < 2000; i++) {
      const team = TEAMS[i % TEAMS.length];
      t.repayment_snapshots.push({ ref: 'R' + i, full_name: 'C' + i, team, payment_expected: 5000,
        todays_status: i % 2 ? 'PAID' : 'UNPAID', arrears: 0, snapshot_type: 'today',
        snapshot_date: day(d), upload_batch: 'b' + d, created_at: day(d) + 'T04:00:00Z' });
    }
    for (let i = 0; i < 500; i++) {
      const team = TEAMS[i % TEAMS.length];
      for (const type of ['initial', 'current']) {
        t.defaulter_snapshots.push({ ref: 'R' + i, team, arrears: 4000, snapshot_type: type,
          weekday: 'FRI', snapshot_date: day(d), upload_batch: 'b' + d + type,
          created_at: day(d) + 'T04:00:00Z' });
      }
    }
  }
  for (let i = 0; i < 2000; i++) {
    // a number on every register row, as a real register has: without one the phone index holds nobody of the register
    // and the search could never be measured finding one (handbook Part 145)
    t.followup_status.push({ ref: 'R' + i, team: TEAMS[i % TEAMS.length], full_name: 'C' + i, contact: '0714' + String(100000 + i),
      arrears: 4000, status: 'Defaulter', fu_status: 'AMETOA AHADI' });
    t.loans.push({ id: 'l' + i, team: TEAMS[i % TEAMS.length], stage: 'approved',
      principal_amt: 300000, approved_date: day(i % 7), track_no: '1', created_by: 'CS1' });
  }
  // A year of imported comment history -- the thing that made the bell cost forty megabytes.
  for (let i = 0; i < 20000; i++) {
    t.followup_comments.push({ id: 'c' + i, ref: 'R' + (i % 2000), team: TEAMS[i % TEAMS.length],
      comment: 'a note', created_at: day(i % 7) + 'T08:00:00Z', created_by: 'OFFICER' });
  }
  for (let i = 0; i < 500; i++) {
    t.complaints.push({ id: 'k' + i, ref: 'R' + i, team: TEAMS[i % TEAMS.length],
      complainant: 'MAMA ' + i, details: 'x', created_at: day(i % 7) + 'T08:00:00Z' });
  }
  Object.assign(t, imprestBook());
  return t;
}

/* THE IMPREST BOOK -- a year and a half of travel dates, mixed statuses, a little under a
   quarter of it retired with receipts on file, so imprestReport and imprestQueue's budgets
   below measure something shaped like the real book rather than an empty table. Sized like
   this file's other fixtures: hundreds of rows, not tens -- and, deliberately, not the tens of
   thousands a defaulter deck runs to, because an imprest book is a company's cash requests, not
   its customers.

   Deterministic, like every fixture in this file: `bucket = i % 20` decides pending/approved/
   rejected (8/9/3 of the twenty), and because 20 is even, `i % 2` inside an approved bucket is
   CONSTANT across that bucket -- so exactly five of the nine approved buckets come out retired
   and four stay "to retire". Worked out once here rather than left to be rediscovered: pending
   360, approved 405 (retired 225, to retire 180), rejected 135, of 900. */
const IMPREST_ROLE_NAMES = ['FIELD OFFICER', 'DRIVER', 'SUPERVISOR', 'RECOVERY OFFICER', 'AUDITOR'];
function imprestBook() {
  const requests = [], retirements = [], photos = [];
  // 540 distinct travel dates -- a year and a half back from NOW -- so a report narrowed to
  // one real day reads a sliver of the book rather than a fortieth of it.
  const travelDay = i => new Date(Date.parse('2026-07-24') - (i % 540) * 86400000).toISOString().slice(0, 10);
  const N = 900;
  for (let i = 0; i < N; i++) {
    const id = 'imp-' + i;
    // Every tenth request is OFFICER's own (code 'O') -- imprestMine needs a real, non-whole
    // slice of the book to measure, not zero and not everything.
    const staffCode = i % 10 === 0 ? 'O' : 'STF' + (i % 60);
    const role = IMPREST_ROLE_NAMES[i % IMPREST_ROLE_NAMES.length];
    const travelDate = travelDay(i);
    const accomDays = 1 + (i % 4);
    const accomRate = 15000 + 5000 * (i % 3);
    const fareAmount = 8000 * (1 + i % 3);
    const accomAmount = accomDays * accomRate;
    const total = fareAmount + accomAmount;
    const bucket = i % 20;
    const status = bucket < 8 ? 'pending' : bucket < 17 ? 'approved' : 'rejected';
    const approvedAmount = status === 'approved' ? Math.round(total * 0.9) : null;
    const decidedAt = status === 'pending' ? null
      : new Date(Date.parse(travelDate + 'T00:00:00Z') + 86400000).toISOString();
    const retired = status === 'approved' && (i % 2 === 0);
    const retireTotal = retired ? Math.round(total * 0.85) : null;
    requests.push({
      id, requested_at: travelDate + 'T06:00:00Z', staff_code: staffCode, staff_name: 'OFFICER ' + staffCode,
      staff_role: role, full_name: 'OFFICER ' + staffCode, mobile: '0700000000', recipient_name: 'OFFICER ' + staffCode,
      email: staffCode.toLowerCase() + '@hope.example', imprest_role: role, pay_mode: 'MOBILE', account_no: '0700000000',
      travel_date: travelDate, destination: 'DESTINATION ' + (i % 40),
      fare_trips: 1 + (i % 3), fare_per_trip: 4000, fare_amount: fareAmount,
      accom_days: accomDays, accom_rate: accomRate, accom_amount: accomAmount,
      other1_desc: null, other1_amount: 0, other2_desc: null, other2_amount: 0, other3_desc: null, other3_amount: 0,
      total_amount: total,
      // A wide free-text field, on purpose -- the exact column imprestQueue used to drag along
      // for every row of the whole table just to answer four counts.
      purpose: 'Field visit to review collection and follow-up with the team on outstanding balances. '.repeat(3),
      status, approved_amount: approvedAmount, comment: status === 'rejected' ? 'Not this quarter' : null,
      decided_by: status === 'pending' ? null : 'THE GM', decided_at: decidedAt, decided_via_email: false,
      funded_amount: status === 'approved' ? approvedAmount : null,
      funded_by: status === 'approved' ? 'THE ACCOUNTANT' : null,
      funded_at: status === 'approved' ? decidedAt : null,
      retired_at: retired ? decidedAt : null, retire_total: retireTotal,
      retire_balance: retired ? approvedAmount - retireTotal : null,
    });
    if (retired) {
      retirements.push({ id: 'ret-' + i, request_id: id, filed_at: decidedAt, filed_by_code: staffCode,
        filed_by_name: 'OFFICER ' + staffCode, fare_actual: fareAmount, accom_actual: Math.round(accomAmount * 0.85),
        other1_actual: 0, other2_actual: 0, other3_actual: 0, total_actual: retireTotal,
        notes: 'Receipts attached.', photo_count: 2 });
      for (let p = 1; p <= 2; p++) {
        photos.push({ id: id + '-p' + p, request_id: id, seq: p, data: 'data:image/jpeg;base64,AAAA', bytes: 900 });
      }
    }
  }
  return { imprest_requests: requests, imprest_retirements: retirements, imprest_photos: photos,
    imprest_roles: IMPREST_ROLE_NAMES.map(r => ({ role: r, accommodation_per_day: 15000,
      updated_by: 'A', updated_at: '2026-01-01T00:00:00Z' })) };
}

/** Counts every request the code sends, exactly as fetchAll issues them.
 *
 *  `rpc` calls count as a round trip AND their rows count too. Leaving the rows out would let
 *  the whole point of the team-day totals go unmeasured -- and worse, would let a future
 *  database function that returned a row per customer sail through this guard. */
function counting(tables, opts) {
  const db0 = fakeDb(tables, opts);
  let trips = 0, rows = 0;
  const wrap = q => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => {
      trips++; if (Array.isArray(r.data)) rows += r.data.length; return res(r);
    }, rej);
    const v = o[p];
    return typeof v === 'function' ? (...a) => { const out = v.apply(o, a); return out === o ? wrap(o) : out; } : v;
  } });
  /* An RPC goes through the SAME wrapper a table read does, so `.range()` chains and each PAGE
     is counted where it is answered rather than where it is asked for. Counting at the call
     instead was what made a capability check -- one extra `db.rpc(...)` that was never sent --
     show up as a round trip nobody paid for. */
  return { db: { from: n => wrap(db0.from(n)),
                 rpc: (n, a) => wrap(db0.rpc(n, a)),
                 _dump: n => db0._dump(n) },
           stat: () => ({ trips, rows }) };
}

/** THE ANNUAL REPORT'S BOOK: the ordinary book plus the leader history as it stands once the
    workbooks' leaders have been loaded -- the real ~2,000 stretches, with the flag the first admin's
    open sets. That is what EVERY open after the first reads; the one-time load is measured on its
    own, further down. */
function annualBook() {
  const t = bigBook();
  t.settings.push({ key: 'ANNUAL_HOLDERS_LOADED', value: 'done' });
  t.team_holders = expandHolderData(HOLDER_DATA);
  return t;
}

const ADMIN = { code: 'A', name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'upload'] };
// Ticked for the ordinary screens -- see the note beside GMO in portal.test.mjs.
const OFFICER = { code: 'O', name: 'OFFICER', role: 'GMO', teams: [TEAMS[0]], tabs: USER_TABS.slice() };
// A recycling leader who has been granted the Daily Checklist tab -- the person that screen is for.
const LEADER = { code: 'L', name: 'LEADER', role: 'GMO', teams: [TEAMS[0]], tabs: USER_TABS.concat(['checklist']) };
// A holder of the advance report who is not an admin: the report is their desk's, not the zone's.
const ADV_DESK = { code: 'G', name: 'GMO G', role: 'GMO', teams: [TEAMS[0]], tabs: ['advrep'] };

/* ROWS ARE A BUDGET TOO, and leaving them out is how three unbounded reads of the comment log
   sat behind a guard that was passing. A filtered fetchAll costs ONE round trip and can still
   drag two hundred thousand rows across the wire -- the trip count says nothing about it. So
   every screen declares both, and the row budget is the one that catches "select everything and
   sort it here".

   THERE ARE TWO NUMBERS FOR EVERY SCREEN NOW, because there are two live worlds. The team-day
   totals arrive with db/migrations/2026-08-05-snapshot-totals.sql, which is pasted into the SQL
   editor by hand -- so until that happens the same code reads rows and adds them up itself. The
   pair of budgets is what makes the saving a fact rather than a claim, and it stops the SLOW
   path quietly rotting on deployments that have not run the migration yet.

   screen, portal function, args, who, TRIPS, ROWS, TRIPS(migrated), ROWS(migrated) */
const BUDGETS = [
  /* Back DOWN from the month-ledger raise (32 trips, 5,200 / 1,200 rows) when the month was
     retired to the chip, then 22 -> 24 trips for the PERFORMANCE STRIP: two more week-sized
     totals reads, because every percentage on the strip says which way it moved and movement
     needs LAST week. Week-sized aggregate calls are the question shape this database answers
     fastest; the row budgets stay at their week-only values because a totals week is a
     handful of per-team-per-day rows, never customers. */
  /* 24 -> 30 for the ORODHA'S MONTH COLUMNS -- "so that we always see today's performance
     and monthly progress". The month came back to the dashboard as percentages per team, off
     the same remembered ledger the month report fills: one settings row, week-sized aggregate
     slices, two trips each. The dashboard fills at most two slices per load (the live week
     and one frozen week -- DASH_MONTH_SLICES), so a cold month costs it four aggregate trips
     plus the ledger write, and a warm month two plus the write; this fixture is a cold July
     of four slices, measured at 29 / 28 trips -- 30 / 29 once the Orodha's Col column
     read the collection officers off their access codes, one small read. The rows move with it -- 5,000 -> 5,500 and
     400 -> 900 -- because the ledger is ONE SHARED STORE, filled unscoped by whoever loads
     first so that an admin and a one-team officer read the same month: a slice is every
     team's per-day totals (~180 aggregate rows on this 40-team book), never a customer row,
     and the officer's screen pays for the company's slice the same as the admin's does.
     Measured at 5,072 / 753.

     THIRTY-ONE, AND THE THIRTY-FIRST IS THE ONE THAT PAYS FOR THE OTHERS. The cached deck
     totals ask ONE small read -- which days are built -- before serving any team-day question
     from a small table instead of aggregating a hundred and ten thousand deck rows. It is asked
     once per process per minute and shared by every question asked together, so in the field it
     is not one per dashboard at all; a fixture builds a fresh database per call, so here it
     shows as exactly one. Raised deliberately: one index read to skip several multi-second
     aggregates is the trade this whole change is, and it belongs in the diff.

     THIRTY-TWO, AND THE THIRTY-SECOND IS ILIYONASIA -- "the col% of excels and our system
     differ ... he is worried we are not including iliyonasia in collected". He was right, and
     the reason is that the register was applied on the weekly report and the leader reports
     and nowhere else, so this screen's Col % and that report's Col % were two answers to one
     question.

     ONE trip, not two, and the difference is the point. This screen asks for the register
     twice -- once for its own figures, once inside buildDashboard -- and the first version of
     the change paid for both. It is now read WHOLE and memoised per database client for a
     minute (see adjustments.js), so a second caller in the same request pays nothing, and in
     the field one read serves every screen and every handset behind it for that minute. A
     fixture builds a fresh database per call, so here it shows as exactly one.

     Could the database do it instead? It already is -- what comes back is the answer, not a
     book to sift: a hand-typed register of tens of rows, config-sized like `settings` and
     `teams`, which are memoised in exactly the same way and for exactly the same reason. The
     row budgets below are untouched because it adds no measurable rows. */
  /* +2 TRIPS EACH (2026-09-21): recovery_standing, the one rule for every recovered figure.
     One call inside the shared core (buildDashboard: today's standing, the figure the phone's
     strip shows), one for this screen's own dates -- the seven tiles, the week's end and last
     week's end -- both cached per scope for a minute. They replace arithmetic over rows this
     screen already read; the rows they cost are one per team per date asked. */
  /* +3 TRIPS EACH (2026-10-12): the legal recovery card on top -- "the single card on top
     too". The scoped notice register, the ledger fold and the week's payments against notices
     (legalLedgerWeek_), the same reading as the deck's legal slide. Could the database do it
     instead? The fold is the database doing it; what comes back is the register and a week of
     payments against it, never the two-week payments book. Rows unchanged: both are small. */
  /* 37 -> 39 (2026-11-14): EARLY COLLECTION, WEEK-OVER-WEEK -- "Early Collection % should be
     of week and showing rise or fall as the other widgets" / "the card ... should be of 5
     days as the others", reversing #691's own month-to-date choice. Two more week-sized
     totals reads (type:'initial', this week and last), the identical shape expWeek/expPrev
     already pay for the 'today' sheet -- THIS week unbounded (the tile's own headline figure
     now, not only its arrow), LAST week budgeted under dashPrevBudget_ for the same reason
     expPrev already is. Could the database do it instead? It already does: expectedTotalsInRange
     is the one aggregate function every week-sized read on this screen goes through. Rows
     unchanged -- a week of early-collection totals is a handful of per-team-per-day rows,
     never customers, the same as every other week-sized read here.
     39 -> 40 (2026-11-14, same day): THE LOAN PIPELINE WIDGET'S REPLACEMENT -- "Remove the
     Loan pipeline widget at dashboard replace with expected defaulters recovery cards Monday
     to Sunday with rising and falling arrows as usual". Two more reads (expdfRecoveryTotals,
     this week unbounded and last week budgeted, the identical this-week/last-week asymmetry
     above) MINUS one removed: `stageCounts`, the pipeline funnel's own read, left with the
     widget it existed for -- net +1, not +2. Could the database do it instead? It already
     does: db/RUN-ME-056 is one grouped call, the same shape as every other totals read here,
     never a read per team or per officer. Rows unchanged -- a week of team-day totals, never
     customers.

     UNCHANGED BY db/RUN-ME-057 (2026-11-15): the card now reads each day's own cycle-day
     list instead of the whole book -- the same two calls, the same team-day rows back, one
     function for another. AND BY db/RUN-ME-058 (2026-11-16, expdf_team_day_recovery_totals):
     the same two calls again; this week's now waits at most DASH_EDR_BUDGET_MS.

     40 -> 41 and 39 -> 40 (2026-11-24, handbook Part 151): THE LEGAL CARD'S CALLS HALF -- "in summary and in the data rows of Legal
     Recovery widget ... at dashboard tab, should include call recovery". ONE more call, legal_phone_week (the week's stamped phone rows,
     the function the Legal tab asks for the same week), in the wave this screen already makes, so it adds no wall time unless it is the
     slowest read in it, and under DASH_PHONE_BUDGET_MS (2 s): past that the card is drawn from the notices alone and says so. Could the
     database do it instead? It IS the database: the calls are stamped by pg_cron (db/RUN-ME-089), the portal only adds them up by the
     definitions it already has (legalGrandTotals_ = legalGrand_ for the total row, so the dashboard and the Legal tab cannot differ).
     Rows unchanged: the stamped rows of one week for the scope, a few hundred at most. Where the file is not run the function is
     answered "missing" once and remembered five minutes (a cheap failed call, no row). Not on an upload or a call.

     41 -> 42 and 40 -> 41 (2026-11-30, handbook Part 176): WHAT THE CONFIRMED WRITE-OFFS OWE. "Already written off customer's arreas
     shouldn't count to total arreas of a team ... a team has 100m total def of 40 customers and 3 have 2m, so total arrea of the team
     should count 98m" -- the owner, 29 Nov. ONE more call, writeoff_cells (db/RUN-ME-095: per team and deck day, what the confirmed
     customers owe on that day's current deck), in the wave this screen already makes beside the Iliyonasia register, so it adds no
     wall time unless it is the slowest read in it, and under the same ADJ_BUDGET_MS (1.5 s): past that, or where the file is not run,
     or on any failure, every figure is exactly what the decks say and the Write-off tab says so. Could the database do it instead? It
     IS the database: the portal never adds a customer up, it takes the team's cell off both arrears books (recovery does not move).
     Rows unchanged: the cells of one week for the scope (a few dozen at most, none until an admin confirms a write-off). Remembered
     a minute for each server, shared while in flight, so the field pays one such call a minute for each server, not one for each
     screen; with nobody confirmed the function reads one small table and no deck. Not on an upload. On a call only through the
     phone's T.DEF (the next row's note).

     41 and 42 UNCHANGED (2026-12-02, handbook Part 195): A LAWYER'S OWN SCREENS READ HER OWN CALLS ("THREE / 95,000 / 25,000 / Sounds the
     thing"). A viewer who holds teams first asks whether she is a lawyer (legalOwnKey_: the Legal role setting, from the settings the screen
     reads anyway). A lawyer then asks db/RUN-ME-098's legal_phone_week_by_caller INSTEAD OF legal_phone_week, never beside it: still ONE
     call in the same wave; where the file is not run the old call is made after the failed one (a cheap failed call, once in five minutes). The
     first form of this change made this row 42 for a one-team viewer, and the reason is the lesson: the wave asked for the same setting
     SIDE BY SIDE on a cold memo and each asker went to the database. The settings read is now held IN FLIGHT as the teams' and the codes' reads
     already are (readSettings), so the second asker waits on the first: no ceiling is raised. Nothing on an upload or a call. */
  ['Dashboard (all teams)',   'dashboardFull', {}, ADMIN,   83,  90000,  42,  5500],
  ['Dashboard (one team)',    'dashboardFull', {}, OFFICER, 63,  40000,  41,   900],
  /* THE COMPANY'S LINE FOR A SCOPED ORODHA (2026-10-16): "the red conditional format from the whole company is what they
     see ... not their own pivot ... They can't see company wide data". A second call the screen makes after it has
     painted, so the dashboard's own budget above is untouched. COLD it is the whole-book dashboard (the line is its grand
     row), so it carries that screen's numbers; WARM it is zero trips -- the line is remembered for ten minutes per
     deployment and the whole-book viewers' own dashboards refresh it -- so three hundred team codes in one morning cost
     one such read, not three hundred. Could the database do it instead? It does: these are the same aggregate reads the
     all-teams dashboard already makes. */
  ['Company line (one team, cold)', 'orodhaJudge', { rows: [{ team: 'KONGOWE', tColPct: 50 }] }, OFFICER, 83, 90000, 42, 5500],   // 40 -> 41 with the dashboard it reads (Part 151); 41 -> 42 for the write-offs' cell, the same one call (Part 176)
  /* THE MONTH'S STRIP ON THE PHONE'S NOTIFICATION BAR (2026-12-01, handbook Part 190): "take a monthly strip of performance sales, early col, col and rec
     at notification bar". The installed app asks for it about twice an hour for every signed-in handset. COLD it is the whole-book dashboard, exactly as the
     company line above is (its figures are the JUMLA of the person's own rows of that answer's Orodha), so it carries that screen's numbers; WARM it is ZERO
     trips: the company's rows are kept in memory for the whole process (refreshed for free by every whole-book viewer's dashboard, else at most once in half
     an hour once two readings agree; one confirming reading five minutes after a first or a changed one; and while nothing settles, because the database
     fails or the month is not whole, after 5, 10, 20 and then every 30 minutes: Part 190, addendum 1), and a phone's own request only adds its teams' rows
     up. Three hundred phones cost one such read, not three hundred: test/month-strip.test.mjs counts it (fifty asks at once are one dashboard; the ask at
     five minutes is one more; the fifty-nine asks of the half hour after it read nothing). Could the database do it instead? It does: these are the
     aggregate reads the all-teams dashboard already makes. Not on an upload or a call. */
  ['Month strip (one team, cold)', 'monthStrip', {}, OFFICER, 83, 90000, 42, 5500],
  /* +3 TRIPS (2026-10-12): the legal recovery slide -- "add legal recovery slide at presentation,
     todays and weekly recovery columns as pmo recovery does". The notice register scoped like
     every other read here, the ledger fold, and the week's ledger rows. Could the database do
     it instead? The fold IS the database doing it; what comes back is a few hundred register
     rows and the week's payments against them, never the two-week payments book. Rows
     unchanged: both are small. (A fourth trip, the roles table, went the same day: the lawyers
     are the codes whose ROLE is legal, read off the codes this screen already holds.) */
  ['Officer boards',          'officerBoards', {}, ADMIN,   53,  60000,  33,  5000],
  /* THE CUSTOMERS BEHIND A RECOVERY TILE -- the one per-customer read on the dashboard, and
     only when a tile is pressed: one day's initial and current decks for the scope, raw, plus
     the register. 500 customers x 2 decks in this fixture. Same read in both worlds. */
  /* The same reading as 'present' below, as of the card's day (2026-09-21): the two present
     decks through defaulterBook as they stood on that date. Same cost as the export. */
  ['Recovery customers (day)', 'recoveryCustomers', { date: '2026-07-24', mode: 'day' }, ADMIN, 8, 1400, 8, 1400],
  /* The export's reading: the two present decks through defaulterBook, exactly as the upload
     page's export reads them -- 500 x 2 deck rows plus the per-team deck-date index the
     initial deck is resolved from. Same cost as pressing the two export buttons. */
  ['Recovery customers (present)', 'recoveryCustomers', {}, ADMIN, 8, 1400, 8, 1400],
  ['Defaulters Followup',     'followup',      {}, ADMIN,   10,  10000,  10, 10000],
  ['Expected Repayment',      'expectedDay',   { type: 'today' }, ADMIN, 10, 10000, 10, 10000],
  ['Loan Applications',       'loanPipeline',  {}, ADMIN,   10,  10000,  10, 10000],
  /* THE TAB, AS THE TAB ACTUALLY LOADS IT. The three answers on this screen -- the month's
     widgets, the day's list, the week by team -- each read the whole applications book for
     itself, in parallel, which is what put it past the client's 45 seconds. They come from the
     same rows, so the tab reads them once. Two trips: the loans book and the small teams list.
     A budget here is the only thing that stops that being undone by somebody (me) adding a
     fourth question to the screen without counting what it already asks for. */
  ['Applications tab',        'appsTab',       {}, ADMIN,    4,  20000,   4, 20000],
  ['Promise to Pay',          'promises',      {}, ADMIN,   10,  10000,  10, 10000],
  /* A report over a date range must read that range -- there is no honest way to count a
     week's follow-up comments without them. It is already narrowed to the six columns it uses
     and to the window asked for; what is left is proportionate. The officer-scoped row below
     is the proof that the team narrowing works: a fortieth of the same report. */
  ['Follow-up report',        'followupReport', {}, ADMIN,  10,  30000,  10, 30000],
  ['Follow-up report (one team)', 'followupReport', {}, OFFICER, 10, 1500, 10, 1500],
  /* The one that was worst, and the one the Monday meeting is read from. Count 1-6 still reads
     two decks as customer rows -- it compares each PERSON's Monday arrears against their
     arrears at the end of the week, which no team total can answer -- so the row budget here
     stays above zero on purpose. Everything else on the report is a sum. */
  // +1 trip (2026-09-21): recovery_standing for the five days and the week's end, one call.
  /* 15 -> 16 (2026-11-30, handbook Part 176): the confirmed write-offs' cells (db/RUN-ME-095), asked in the same wave as the
     Iliyonasia register the week already reads, because the week's arrears books are corrected by the register and must leave
     the written-off customers out on the same terms (recovery does not move). One call, a minute's memory for each server, its own
     time limit; no deck row is read for it and none at all until an admin confirms a write-off. A portal screen: nothing on an upload or a call. */
  /* 16 -> 18 trips, 3,500 -> 5,000 rows (2026-12-15, handbook Part 235): the credit analyst's own monthly progress table
     (item 13's own words) reads ONE more bounded range of loans, this calendar month through the shown week's own end,
     never more -- the same filtered, date-and-team-scoped select every other figure on this screen already is, so there
     is no cheaper way to ask the database for it. Measured on this fixture: 18 trips (the extra read pages in two, the
     fixture's own loans table being large enough to split there) and 4,771 rows -- the month's own window fully contains
     the week's, so the same loans the screen already reads once for `loansAll` are read a second time here, by a second
     query; no cheaper shared read exists without threading the week-scoped loans into the month computation, which a
     later chat may do if this grows further. The figures themselves cost nothing more to compute. */
  ['Weekly report',           'weekly',        {}, ADMIN,   45,  90000,  18,  5000],
  /* Handbook Part 267 (2026-12-21): the bell carries the open promotion cases that ask the person's role, so it pays ONE more read, cold: the newest hundred open cases, one trip, one
     try, kept for fifteen seconds for the whole process and shared by everybody who rings it (a second ring inside the fifteen seconds pays nothing for it; a write of a case drops it).
     Measured on this fixture: 4 -> 5 round trips for the admin and 5 -> 6 for one team, cold, and the same warm; the ceilings below are unchanged and hold. */
  ['The bell',                'notifications', {}, ADMIN,    6,    200,   6,   200],
  ['The bell (one team)',     'notifications', {}, OFFICER,  6,    200,   6,   200],
  /* =====================================================================================
     EVERY REMAINING NAV, SO "ALL NAVS" IS A CEILING RATHER THAN A PROMISE.
     =====================================================================================
       "the postgress war should check efficiency in all navs existing"
       "Slow speed is almost everywhere thats why i said all navs"

     Two thirds of the sidebar had no budget at all, which is how a screen gets slowly worse
     with nothing turning red. These numbers are what each one MEASURES on this fixture today,
     rounded up a little -- a ceiling, not a target. Raising one is allowed in the same commit
     as the change that needs it, with the reason in the diff, and the first question is always
     "can the database do this instead of me?".

     They will not catch a throttled instance, and nothing here can: when arithmetic with no
     table behind it takes ten seconds, every screen is slow whatever its shape. What they DO
     catch is the thing I did to the Applications tab -- three full reads of one table where
     one would do -- which is the only part of "slow everywhere" that is mine to fix. */
  /* 24 -> 27 trips, 20 -> 23 trips, 4,500 -> 5,000 rows (2026-12-15, handbook Part 236): "it should be today, week and monthly"
     -- the owner, of this same screen. The monthly view mirrors today's own (the month's first deck against the latest
     current deck within it, the SAME role grouping function, `groupLeaderRows_`, used for both), so it costs exactly what
     today's own comparison already costs: two more deck reads (the month's initial and current snapshots) and one more
     write-off-cells read, for the month's own window rather than the week's -- three more round trips in BOTH worlds,
     measured on this fixture (27 and 23). The two write-off windows cannot share one read: a week and a calendar month
     are different spans, so this screen now legitimately asks for the cells twice, once each. Rows: 24,541 un-migrated,
     well inside the 26,000 already there (unraised); 4,661 migrated, over the tighter 4,500, raised to 5,000. The
     figures themselves cost nothing more to compute than today's own. A portal screen: nothing on an upload or a call. */
  ['Leader reports',          'leaderReports',       {}, ADMIN, 27, 26000, 23, 5000],
  ['Month report',            'monthReport',         {}, ADMIN, 16,  5000, 22, 5500],
  ['Credit analysts',         'credit',              {}, ADMIN, 14,  4000, 12, 4200],
  /* 6 -> 7 trips and 1,000 -> 1,100 rows (2026-11-02): the Orodha / List carries Initial arrears
     and Recovered after D.S, which need today's initial deck -- one more deck read, and that deck
     is as long as the current one (1,040 rows measured here against about 520 before). Only ref,
     team and arrears are asked for, scoped at the database, by the same read and rule as
     Defaulters Followup. The database cannot hand the pairing over without a function that has to
     be pasted by hand, and this screen must work without one. */
  /* 7 -> 8 trips (2026-11-13): "should reflect to alltime data past present and future" -- a
     customer missing from today's deck entirely is found through ONE new round trip
     (ghostRowsFor_, db.rpc('defaulter_ghost_rows'), db/RUN-ME-055), ALWAYS attempted, never
     skipped for a cache miss alone -- the one call that exists to ask it covers every team in
     one request, not one per team (an earlier draft of this did exactly that, and this test is
     what caught it: 47 trips, not 8). Not asked for at all without a migration run: a database
     without it answers the usual PGRST202 and this screen reads exactly as it did before,
     same row count. */
  /* 8 -> 7 trips (2026-11-23, handbook Part 136): that round trip is gone again. "How comes staff are
     seeing expected defaultes with cleared like 62561111341 who are not even in the initial file of
     today" -- the all-time lookup put every customer who had ever left the files on today's lists, so
     it is no longer asked by any screen. EVERY Exp.Def budget below drops by that one trip (the report
     by day, week and month, the card behind a name), the phone's daily summary by one, and the phone's
     own Exp.Def list gets the budget it never had. */
  /* 7 -> 8 trips (2026-11-29, handbook Part 173): the demand-notice mark. "A ref no in defaults and has a demand notice, always have it labelled with a small
     cycle and a small letter d inside" -- the list is a list of defaulters, so its rows are marked from the ONE set of REFs that have a notice (api/_lib/notice-marks.js:
     one column of one table, ~1,500 rows, read once for the whole process and kept five minutes, shared with the phone and every other screen that marks). A COLD
     process pays it, started at the same moment as the screen's own reads; a warm one pays nothing (the notice-marks test counts that). Could the database do it
     instead? It does: the set is the database's own column, asked for by one small read; marking each row is a lookup in memory. Nothing on /api/upload or /api/call. */
  /* RAISED 8 -> 9 trips (2026-11-30, handbook Part 179): the circled 18. "add a 18 in a cycle icon so as to notice extra followeiup customers by just card" -- the list is a list of defaulters, so its
     rows are marked from the ONE set of REFs in Extra followup (api/_lib/extra-marks.js: one small database function, db/RUN-ME-096, asked once for the whole process, kept half an hour, served at
     once while it is refreshed behind, shared with the phone and every other screen that marks). A COLD process pays it, started at the same moment as the screen's own reads and the
     d's; a warm one pays nothing (the extra-marks test counts that). Could the database do it instead? It does: the set is the database's own answer, marking each row is a lookup in
     memory. Nothing on /api/upload or /api/call from this screen. */
  ['Expected defaulters',     'expectedDefaulters',  {}, ADMIN,  9,  1100,  9, 1100],
  /* 10 -> 14 trips and 1,500 -> 2,000 rows (2026-11-02): every board row now carries the week's
     calls, talk and comments ("Add columns of No of calls + duration ... and no of comments"),
     by the card's own rule, for the whole report in FOUR reads whatever its size: the HOPE
     Calls roster (two columns, a few hundred rows -- the teams table and the roster spell a
     name in different cases and .in() is exact-case), the leaders' portfolio calls of the
     week, the replacement numbers recorded under ANA NAMBA NYINGINE (only when there are
     calls to match), and the leaders' comments of the week. Never one read per leader. This
     fixture names no leader with a book, so none of the four is made here; the ceiling is the
     live shape. Since 23 Dec 2026 (Part 312) a fifth, one row, beside the calls when there are
     calls to read: the minimum seconds that make a dial a call. */
  ['Rotation report (expdf)', 'expdfReport',         {}, ADMIN, 13,  2000,  12, 1700],
  /* The same report for a week (Monday's deck is one more read) and for a month (the month's
     first deck: one date query and one deck read more). The day, the default, reads neither. */
  ['Rotation report (expdf, week)',  'expdfReport', { period: 'week' },  ADMIN, 14, 2000, 13, 1700],
  ['Rotation report (expdf, month)', 'expdfReport', { period: 'month' }, ADMIN, 15, 2000, 14, 1700],
  /* The card behind a leader's name on that report: the same five deck reads, then the week's
     work by the same four reads as the report (the roster read by that one name). Measured with
     a leader nobody has registered (the calls and replacement-number reads are then not made)
     and stated at the full shape. */
  ['Rotation report: one leader', 'expdfLeader', { role: 'MANAGER', leader: 'MGR TEAM01' }, ADMIN, 10, 1500, 9, 1200],
  /* RAISED 8 -> 9 trips (2026-11-30, handbook Part 179): the circled 18. "add a 18 in a cycle icon so as to notice extra followeiup customers by just card" -- the list is a list of defaulters, so its
     rows are marked from the ONE set of REFs in Extra followup (api/_lib/extra-marks.js: one small database function, db/RUN-ME-096, asked once for the whole process, kept half an hour, served at
     once while it is refreshed behind, shared with the phone and every other screen that marks). A COLD process pays it, started at the same moment as the screen's own reads and the
     d's; a warm one pays nothing (the extra-marks test counts that). Could the database do it instead? It does: the set is the database's own answer, marking each row is a lookup in
     memory. Nothing on /api/upload or /api/call from this screen. */
  ['Assignments',             'assignments',         {}, ADMIN,  9,  3000,  9, 3000],
  /* 5 -> 6 migrated, 5 -> 7 until then (2026-10-30): the all-time PAR's denominator -- every
     sale's total loan (P+I), per team -- is one grouped call (RUN-ME-047). Before that is
     pasted the call comes back "no such function" and the sales' team and amount columns are
     read instead: the failed call and the read, two trips and every sale row (2,540 on this
     fixture, 800 -> 3,500; tens of thousands on the live book, and the screen says so). That
     is the cost of not pasting RUN-ME-047, measured here so it stays visible; the migrated
     world keeps 800. */
  ['Portfolio at Risk',       'par',                 {}, ADMIN,  7,  3500,  6,  800],
  /* THE ANNUAL REPORT, COLD: a whole year of every team, measured here on a July with nothing
     stored. One read of the stamps (team_months), the registry (memoised), ONE call for the
     year's sales (the database's own sum once RUN-ME-049 is pasted; until then every sale row
     of the year, which is the un-migrated row budget on the left), the adjustments, the two
     summary reads made ONCE for the whole stretch, then the ledger month by month -- seven
     months here, each its week-sized slices plus the one write that stores them. That store is
     the point: a finished month's ledger is kept, so the second open of a year pays the stamps,
     the sales and the live week only -- the warm test under this table measures that. */
  /* 12 -> 14 trips and 2,100 -> 4,000 rows (83 trips and 2,800 rows migrated, from 81 and 950) for
     THE LEADER HISTORY (RUN-ME-050). Who held each team, month by month, is the one thing the
     Annual Rep tab cannot ask the database to add up: it is read as stretches, ~1,840 of them for
     2026 on the real workbooks (every team, every role, a stretch per change of holder), which is
     two pages of the 1,000-row ceiling. It is read once per cold open -- the answer is kept a
     minute -- and never on /api/upload or /api/call. Narrower than "everything": only the
     stretches that touch the year, scoped to the user's teams at the database. If this grows
     again the question is whether finished months' holders should be frozen into the ledger. */
  ['Annual report (cold year)', 'annual', { year: 2026 }, ADMIN, 14, 4000, 83, 2800],
  /* THE ANNUAL DECK'S BOOKS (the Export deck button on Annual Rep, pressed -- never on open, never
     on upload or call): the PAR tab's answer, the latest Expected deck and the legal register read by
     the same readers their tabs use, then grouped by region on the server. So its cost is those three
     tabs' costs added, and it pays what they pay: the defaulter deck twice (PAR and the register each
     read it, exactly as when both tabs are open), the expected deck once, the loans' all-time totals.
     The answer is kept a minute. Un-migrated 17 trips / 5,100 rows (the all-time totals read every
     sale row); migrated 15 / 3,100. If it grows, the question is whether a section is reading
     customers a tab does not. */
  ['Annual deck books',       'annualBook',          { year: 2026 }, ADMIN, 18, 5300, 16, 3300],
  ['Complaints',              'complaints',          {}, ADMIN,  4,   800,  4,  800],
  /* PMO deductions: the window's rows, the balances outstanding before it, the teams and
     the two settings (reporter rate, HR roles) -- one journey each, scoped at the database. */
  ['PMO deductions',          'deductions',          {}, ADMIN,  5,   800,  5,  800],
  /* THE WEEK'S DEDUCTION CASES PER TEAM (25 Nov 2026, handbook Part 164, addendum 6): the Presentation's Abnormal card -- "show weekly deduction case counts per
     team counts too". ONE read of one week's lines, four narrow columns, scoped at the database; no settings, no codes, no teams table (the tab's own read above
     makes five). Called by the Presentation only, after its two heavy reads, never by the dashboard (whose cached answer is shared by people who do not hold the tab:
     test/deductions-week.test.mjs holds that). Nothing on /api/upload or /api/call. */
  ['PMO deductions, the week per team', 'deductionsWeek', {}, ADMIN, 1, 400, 1, 400],
  /* SALARY ADVANCE: the registry, the ask, the GMO's queue, the report -- the teams read (two
     trips: the teams and the codes laid over them), the amounts setting where the form needs
     it, and one or two reads of the two RUN-ME-044 tables, each zone-scoped at the database. */
  // +1 trip (2026-10-14): the role names, for the form's ROLE picker.
  // +1 trip on the real book (22 Dec 2026, handbook Part 277), not measured here because this fixture's register is empty: the cars of the viewer's teams, one narrow read, only for a
  // person who may choose a driver and only when somebody on the list can be one, after db/RUN-ME-132 (test/fleet-driver.test.mjs holds that it is read only then).
  ['Advance: HR registry',    'advStaff',            {}, ADMIN,  5,  1520,  5, 1520],
  /* +2 trips each (RUN-ME-045, 2026-10-14): the roles and the codes, which are the routing
     table -- who approves which role, who supervises which code (advRouting_). The ask reads
     it to say who will see the request; the desk to decide what it shows. A named supervisor's
     desk adds one read of their people's requests by code, narrowed at the database.
     +1 trip on the ask (2026-10-14): the history of the viewer's role in their zones, narrowed
     at the database to that role and those zones, 100 rows at most.
     A zone-scoped code (not this admin) pays two more on the ask (2026-10-14): the department
     rows of its role (HQ - CREDIT, MANAGEMENT; narrowed to the role's first word) and the
     role's requests that carry no zone. */
  ['Advance: the ask',        'advRequestPage',      {}, ADMIN,  9,  1800,  9, 1800],
  ['Advance: GMO queue',      'advQueue',            {}, ADMIN,  7,  1000,  7, 1000],
  /* THE REPORT IS AT ITS CEILING SINCE 9 Dec 2026 (handbook Part 206): the amounts are set for each role, so Finance's and an admin's report reads the
     roles' names for the card's role box: one small read (the role column of the roles table), in the wave it already makes. Measured: 4 trips before,
     5 now; the ceiling of 5 is NOT raised. The ask (7 before and after) and a desk's report (6 before and after) read nothing more: their routing
     table already names the roles. */
  ['Advance: report',         'advReport',           {}, ADMIN,  5,  1500,  5, 1500],
  /* A DESK'S report (2026-10-14) -- "Roles with advance reports granted see all requests
     regardless not approving those people": +2 trips for the routing table (the roles, the
     codes) and the queue's two narrowed reads (by req_code for a named supervisor, by req_role
     for the roles routed to the desk), each skipped when the desk has none -- so 7 for this
     GMO with nothing routed, 9 at most. An admin's report reads no routing: the whole window. */
  ['Advance: report (a desk)', 'advReport',          {}, ADV_DESK, 9, 1500,  9, 1500],
  ['Restructures',            'restructures',        {}, ADMIN,  6,   200,  6,  200],
  /* 6 -> 8: two reads added with the letter rebuilt on the Google Sheets one -- the payments
     made since each notice (one RPC for the whole register, the question the register exists
     to answer) and the letterhead's readiness (one settings read, so the tab can say whether
     the stamp is set rather than a test print finding out). Rows unchanged: one row back per
     notice, never the payments book. */
  /* 8 -> 9: one small staff-table read for the signed-in officer's own number, so the tab can
     say which number their letters will carry and why ("their login phone").
     9 -> 10: the week's ledger rows for the Recovered leo / this week cards -- "add recovered
     leo and recovered weekly cards at demand notice pannel" -- the dashboard card's own
     reading, so the two screens say one figure. No fold trip: notice_payments just folded. */
  /* 24 Nov, the phone card: ONE more trip (this week's stamped phone rows, legal_phone_week); which role is the lawyers'
     comes with the settings read the tab already makes for its letterhead, so no second one. Measured on this fixture:
     8 before, 9 now, in both worlds; the ceiling of 10 is not raised. The annual deck, which reads this register for
     its book of notices, passes `phone: false` and is not charged (17 and 15 trips, as before).
     24 Nov, the grand recovery card (Part 149): NO trip added. The card needs the access codes (who the lawyers are, which teams
     they hold); the tab's first wave already reads them (branchByTeam lays them over the teams) through readCodesAll, the
     memoised read the boards make, and a second call made while the first is in flight shares it. Counted on this tab before and
     after: one read of the codes and nine trips, both times. test/legal-grand.test.mjs pins the one read. */
  ['Demand notices (legal)',  'demandNotices',       {}, ADMIN, 10,   800, 10,  800],
  /* The list behind either card: the register, the fold and the week's ledger. */
  /* 3 -> 5 (23 Nov, "add 'Legal Officer' name between s/n and customer name"): the access codes and the legal-role
     setting, so each row names the lawyer whose code holds the customer's team -- the two memoised reads the dashboard's
     legal boards already make (readCodesAll fifteen seconds, settings twenty, per instance); a cold instance pays them,
     a warm one does not, and this fixture is always cold. A drawer opened by a tap, never a sync or an upload. */
  /* 5 -> 6 (24 Nov, "Legal officers should be added another card of legal recovery by phone"): the week's stamped phone
     rows, ONE small answer of one value (legal_phone_week, db/RUN-ME-089), in the same wave, for the WEEK's list only
     (today's list asks nothing more: test/legal-phone.test.mjs). That one answer serves the phone card and the list behind
     it for the week the arrows are on; the adding up is done here over a few hundred rows. Until the file is run it is one
     cheap refusal, remembered five minutes for each instance. A tap or an arrow press, never a sync or an upload. */
  ['Legal recoveries list',   'legalRecoveries',     { period: 'week' }, ADMIN, 6, 800, 6, 800],
  /* ANOTHER WEEK (the Legal tab's week arrows, 23 Nov): the register and that week's ledger, plus the two memoised reads
     above, FOUR trips -- no fold, since the tab folded when it opened and what is filed for a week that has gone is all
     there is to read. Never more than this week's list asks, which is the ceiling a press of an arrow must keep. */
  /* 4 -> 5 (24 Nov): that week's stamped phone rows, the same one answer as above. Still never more than this week's list. */
  ['Legal recoveries list, another week', 'legalRecoveries', { period: 'week', weekOf: '2026-07-13' }, ADMIN, 5, 800, 5, 800],
  ['Abnormal payments',       'abnormal',            {}, ADMIN,  6,  2500,  6, 2500],
  /* THE TAB'S FIRST OPEN IS THE WHOLE FORTNIGHT (25 Nov 2026, handbook Part 164): "Open Abnormal Payments panel with defaults at the two
     all weeks view, latest is an opt for user". The page sends date 'all' when nothing was chosen; the row above is the latest-day
     reading a press of "Siku ya mwisho" asks for. The whole window is THREE trips on this fixture (the uploaded sheets, the settings
     and the received payments of the window) where the latest day asks one more -- which day is the latest -- and, for rows with no PMO,
     the stage lookups. What that window reads at the live book's size is the test below ('an officer does not download forty teams of
     abnormal payments': 4,000 uploaded rows, an officer reads 100). A portal screen: nothing on /api/upload or /api/call. */
  ['Abnormal payments, whole fortnight (older callers: the tab sent this until 29 Nov)', 'abnormal', { date: 'all' }, ADMIN,  3,  100,  3, 100],
  /* THE TAB'S FIRST OPEN IS NOW THE TWO CALENDARS, YESTERDAY TO TODAY (29 Nov 2026, handbook Part 171): the page sends { range: true } with both
     ends blank and the server answers the two days. The same THREE trips as the whole fortnight (the uploaded sheets of those days, the settings,
     the received payments of the window), and fewer rows: the window is two days, not sixty. Nothing is added to the read: the range only changes the
     dates the three reads are asked for. A portal screen: nothing on /api/upload or /api/call. */
  ['Abnormal payments, two calendars (the tab\'s first open)', 'abnormal', { range: true }, ADMIN,  3,  100,  3, 100],
  /* IMPREST, measured on OFFICER -- the fixture user that already holds impreq/impappr/imprep
     through USER_TABS, exactly as an officer with all three ticked would in the field. Neither
     world differs (imprest calls no rpc), so both budget columns are the same measured number.

     imprestQueue's four counts (pending/approved/rejected/toRetire) are HEAD counts now, same
     idiom as stageCounts() -- 0 rows each -- so "pending", the screen's own default (IMPQ_STATE
     in app.html), pays for the 360 pending rows it actually shows and nothing of the other 540.
     "all" still reads the whole table once, which is what an explicit "Yote / All" asks for.
     Measured: pending 6 trips / 400 rows (40 of them the teams-scope read every OFFICER call
     pays); all 6 trips / 940 rows -- against the OLD SHAPE's fixed cost of one full read
     regardless of filter, which on this same 900-row book was 6 trips / 940 rows for EVERY
     state, pending included. Pending is the number that moved. */
  ['Imprest queue (pending)', 'imprestQueue',  { state: 'pending' }, OFFICER, 7,  500, 7,  500],
  ['Imprest queue (all)',     'imprestQueue',  {}, OFFICER, 7, 1100, 7, 1100],
  /* imprestReport pushes the travel-date range into the query (imprest_requests_travel_date_idx,
     db/RUN-ME-031-imprest.sql) and then scopes imprest_retirements to that narrowed set's own
     ids -- so a single day's report pays for a sliver of the book, not the 900-request/225-
     retirement whole of it. Trips do not move (still one read per table either way, one of
     which used to run unfiltered and now runs narrowed); rows do. Measured: whole history
     3 trips / 1,165 rows; one day (2026-07-24, the two requests travelling that day) 3 trips /
     42 rows. A genuine whole-book request (no from/to at all) is untouched on purpose -- there
     is nothing to narrow it by. */
  ['Imprest report (whole history)', 'imprestReport', {}, OFFICER, 4, 1300, 4, 1300],
  ['Imprest report (one day)', 'imprestReport', { from: '2026-07-24', to: '2026-07-24' }, OFFICER, 4, 120, 4, 120],
  /* imprestMine: the requester's own history, scoped by staff_code at the query -- every tenth
     fixture request is OFFICER's own (90 of 900), plus the rate table and its two-table name
     union for the "add a rate" autocomplete. Measured: 5 trips / 135 rows. */
  ['Imprest: my history',     'imprestMine',   {}, OFFICER, 6,  200,  6,  200],
  /* THE IMPREST RECORD (the owner, 12 Dec 2026, item 16; handbook Part 264): the requester's own average, asked by the request page beside imprestMine. A person's own requests, scoped by
     staff_code and 400 days at the query (their retirement and the admin's check are columns of the same row), the one-row probe and the read of the quick ticks of the retired ones (a
     table that may not exist yet: it is asked about once a minute while it is missing), the Settings line (a reviewer's only: the OFFICER fixture holds the approval tab) and the
     teams-scope read every OFFICER call pays. Measured: 5 trips / 117 rows, the order of imprestMine's own 5 to 6 trips / 135 rows. A portal screen: nothing on /api/upload or /api/call. */
  ['Imprest: my record',      'imprestRecord', {}, OFFICER, 5, 150,  5, 150],
  /* THE DAILY CHECKLIST: the plan (one settings row) and the person's own handful of entries;
     the admin also reads the day's entries for everybody. Measured on this fixture, which has
     no entries yet: the cost is the shape, not the size. */
  ['Daily checklist (leader)', 'checklist',    {}, LEADER, 3,   50, 3,   50],
  ['Daily checklist (GM)',    'checklist',     {}, ADMIN,  4,   50, 4,   50],
  ['Daily checklist plan',    'checklistPlan', {}, ADMIN,  4,   50, 4,   50],
  /* THE CALLS REPORT SITS AT ITS CEILING SINCE 13 DEC 2026 (handbook Part 215): measured 6 trips / 40 rows on this book, 5 / 40 before. The sixth is HR's registry
     (three columns: the staff ID, the name, the status), read beside the report's other reads so that an officer is listed by the staff ID they signed in with,
     under the name HR holds, and never as somebody typed it ("I no longer expect to see fake names at ripoti of staff who login by ID", the owner). It is kept
     a minute for each process, so only the first report of a minute pays it. The ceiling was NOT raised: the next read added to this report needs the database
     to do more instead. */
  ['Calls report',            'callReport',          {}, ADMIN,  6,   200,  6,  200],
  ['Teams & Staff',           'teams',               {}, ADMIN,  5,   200,  5,  200],
  ['Access codes (Settings)', 'accessCodes',         {}, ADMIN,  5,   100,  5,  100],
  ['Best of / Rekodi',        'perfHistory',         {}, ADMIN,  3,   100,  3,  100],
  ['Audit log',               'auditLog',            {}, ADMIN,  3,   100,  3,  100],
  /* THE TWO "error 504"s THIS GUARD WOULD HAVE CAUGHT ON DAY ONE. smsGaps and smsExport used
     to each read the whole defaulter book on their own -- a plain download paid for it once,
     "Save & download" in the gap-fill form paid for it TWICE in the same click -- and nothing
     in this file was watching, because nothing here measured the SMS export at all. Both are
     one fetch of the book now (smsBuild_ in portal-core.js); these numbers are what that
     actually costs on a 40-team, 3,500-defaulter book, with a little headroom -- if a future
     change pushes past them, that is this guard doing its job, not a nuisance to raise blindly.
     PART 197 (2 Dec 2026), NO CEILING RAISED: the sheet now names the LEGAL OFFICER for a defaulter with a demand notice, so each of
     the three asks for the demand notices' REFs (one column of one table, the set the circled d already reads: kept for the whole
     process, so a warm process pays nothing and a cold one this one small read beside the book's own). Measured on this fixture, cold:
     defaulters 5 trips before and 6 now; portfolio and gaps 7 before and 8 now -- the migrated-world ceilings (6, 8, 8) are met
     exactly and are NOT moved: one more read anywhere in the export fails here, which is the point.
     PART 325 (26 Dec 2026), THE THREE MIGRATED-WORLD CEILINGS RAISED BY ONE, AND THIS GUARD IS WHAT ASKED FOR THE REASON: the owner ordered that the
     file carry the number each person signed in with ("sign ins autoupdate teams & staff table leader phone numbers so that when i download sms
     files at upload page i ever get updated ones"). Those numbers live on the handsets' registrations and nowhere else, so the export reads them:
     ONE read of five columns (name, phone, is_leader, registered_at, active), started beside the book's own reads and not after them, the very
     read the Teams & Staff screen makes for the same rule (appPhoneBook). Can the database do it instead? Not without a migration, and every
     path must work without one. Measured on this fixture in both worlds: defaulters 6 trips before and 7 now, portfolio and gaps 8 before and 9
     now; rows unchanged (541 and 10,541: this book has no registration, and the live one holds a few hundred). The ceilings are met exactly
     again (7, 9, 9), so the next read still fails here. A portal download an admin presses: nothing on /api/upload or /api/call. */
  ['SMS export (defaulters)',   'smsExport', { audience: 'defaulters' }, ADMIN, 8, 2000, 7, 2000],
  ['SMS export (portfolio)',    'smsExport', { audience: 'portfolio' }, ADMIN, 10, 15000, 9, 15000],
  ['SMS gaps (portfolio)',      'smsGaps',   { audience: 'portfolio' }, ADMIN, 10, 15000, 9, 15000],
  /* THE READ THAT HUNG THE SETTINGS TAB AND, ON A BAD NIGHT, THE DATABASE UNDER IT. The old
     fallback downloaded every row of eleven tables just to count them -- on this fixture alone
     that was ~45,000 rows for one click of Settings, and on the live book it was the click that
     kept a throttled instance pinned down. Now: with the function, one grouped call; without
     it, eleven HEAD counts that move NO rows. The row budgets are the whole point here.
     (Migrated world is more than one trip because a source with no rows at all answers the
     function with silence, and silence gets one HEAD count to confirm empty-vs-unknown.) */
  ['Storage panel (Settings)',  'storageUsage', {}, ADMIN, 14, 100, 8, 800],
  /* THE FOUR HEAVIEST SCREENS, WHICH HAD NO GUARD AT ALL UNTIL COMMISSION STOPPED OPENING.
     Measured on a live-scale book -- 18,000 defaulter rows per deck-date, the real figure --
     commission pulled 127,644 customer rows in 24 trips and blew the client's 45-second
     deadline. Nothing in this file was watching it, so it grew until a person reported it.

     These budgets are set a little above what each costs TODAY, so they are a ceiling that
     catches growth rather than a target.

     COMMISSION CAME DOWN FROM 140,000 ROWS TO 1,500 -- and not by reading the same thing more
     cleverly. The screen had its own definition of recovery, a per-customer walk against the
     week before, which is why it needed every raw defaulter row of the week and two baseline
     decks besides. It now reads the dashboard's definition -- each day's initial deck total
     minus the same day's current deck total, per team (recoveryByTeam) -- and that needs only
     the summed deck rows every other board reads. Migrated: 11 trips and 642 rows on this
     fixture. Un-migrated it folds the week's raw deck rows once, like the dashboard does, and
     that is the larger budget on the left. If either number has to go back up, the first
     question is what on this screen is reading customers again. */
  ['Commission',              'commission',     {}, ADMIN, 20, 18000, 14, 1500],
  /* THE ILIYONASIA TAB, which had no budget and just grew a conditional read: for the rows
     that NAME a customer it asks the deck, by ref and status, whether that customer has since
     been marked PAID -- so the row can say it has been auto-removed from the commission count
     instead of standing down in silence. Two things keep it at one trip: only the refs the
     page itself lists are asked about, and a page with no ref-carrying rows does not ask at
     all. This fixture has an empty register, which is the ordinary case on most days. */
  ['Iliyonasia',              'adjustments',    {}, ADMIN,  1,    100,  1,   100],
  ['Promise to Pay (report)', 'promises',       {}, ADMIN, 16, 100000, 16, 100000],
  ['Follow-up report (big)',  'followupReport', {}, ADMIN, 14,  85000, 14,  85000],
  ['Credit book',             'credit',         {}, ADMIN, 16,  80000, 16,  80000],
  /* THE WRITE-OFF TAB (29 Nov 2026, handbook Part 175), new rows, nothing raised. The list is the latest current deck for the viewer's teams, narrowed to the nineteen
     columns it draws (api/_lib/writeoff.js): ONE trip for the latest day, one for the day's rows (this fixture's 500 current rows of the latest day; a real book's day is
     about ten thousand, and an unscoped read of it is the Defaulters tabs' own), one for the cases, the door's own read of the teams, and one for the papers' names for every
     sixty cases (none here: no case, no look). Measured 4 trips and 500 rows on this fixture. The card opened from any defaulter card for a holder of the tab is the latest
     day, the customer's rows of it and the customer's case: measured 3 trips and a handful of rows. A portal screen: nothing on /api/upload or /api/call. */
  /* RAISED 4 -> 5 trips (2026-11-30, handbook Part 179): this tab tells the audit whether the circled 18 can be drawn yet (`extraMark`: the file's name when db/RUN-ME-096 is not run), from the same
     cached set every list is marked from (api/_lib/extra-marks.js). A COLD process pays the one small database function; a warm one nothing. The tab's own rows carry no 18 (every one of them is
     an Extra followup customer). It is asked at the top of the screen, beside its own reads. A portal screen: nothing on /api/upload or /api/call. */
  ['Write-off list',          'writeoffList',   {}, ADMIN,  5,    600,  5,   600],
  /* RAISED 3 -> 4, the reason beside it (handbook Part 176, addendum 1): the card an ADMIN opens now asks whether the totals can take a confirmation (the database function, RUN-ME-095), so that the
     dialog and the line under the Confirm button can say so BEFORE the first confirmation (the second reader's finding A5: a confirmation made from a defaulter card said "left out of the team's
     total" with RUN-ME-095 not run). It is the one read the dashboard asks for too, by the same window, kept a minute: on a warm server it is a memory hit and no trip; this fixture is cold. A
     person who cannot confirm and is looking at a case nobody confirmed does not ask it (3 trips). A portal screen: nothing on /api/upload or /api/call. */
  ['Write-off card',          'writeoffCase',   { ref: 'R1' }, ADMIN,  4,   50,  4,    50],
  /* THE EXTRA FOLLOWUP CHECKLIST, NEW (30 Nov 2026, handbook Part 177): "wateja wote wa zamani wamewekewa (extra followup) checklist" -- the owner. EVERY defaulter card now asks for it
     once, after the card is drawn (silent on failure): the staff's own answer for the customer asked, which is the same three small reads the Write-off card was (the latest day, the
     customer's rows of it, the customer's case: three trips) and NOT the one more the admin's card makes for the totals (a person who is not the audit is never told what a total leaves
     out). A scoped person pays the door's own memoised read of the teams besides (the fourth trip: measured 4 on this fixture), which they have paid on any screen already. The papers' names are asked only when a checklist exists. A portal
     screen: nothing on /api/upload or /api/call (a test fails on the word in either). */
  ['Extra followup card (staff)', 'extraCase', { ref: 'R1' }, OFFICER, 4, 50, 4, 50],
];

/* Both worlds, every screen. `rpc: undefined` is a database where the migration has not been
   run: the fake answers "could not find the function", which is exactly what PostgREST says,
   and the code falls back to reading rows. */
const WORLDS = [
  ['migration not run yet', undefined, 4, 5],
  /* The migrated world means EVERY migration, not just the totals: the pipeline funnel's eight
     counts collapse into one grouped call the same way the team-day sums do, and a budget that
     leaves that out is measuring a deployment nobody is running. */
  /* db/RUN-ME-078 (call_board_rollup) is in this list too, as every migration is: the Officer boards screen asks for it first
     and, where it is not installed, adds the week of call logs up from the rows (boardRowsFromLogs). Measured on this fixture
     (2026-11-20): 26 trips before the change, 27 un-migrated (one cheap failed call, remembered five minutes per server
     instance), 21 here, unchanged by it: the function REPLACES the week's read. Budgets unchanged: the ceilings above are
     far over all of these. */
  /* db/RUN-ME-089 (legal_phone_week) likewise: the Officer boards, the Legal tab and the week's Legal list each ask it once
     (measured 24 Nov: Officer boards 27 -> 28 un-migrated and 21 -> 22 here; the ceilings above are far over both). */
  ['team-day totals', { rpc: { ...SNAPSHOT_TOTALS_RPC, ...LOAN_STAGE_RPC, ...STORAGE_USAGE_RPC, ...LOAN_TOTALS_RPC, ...LOAN_MONTH_RPC, ...EXPDF_RECOVERY_RPC, ...CALL_BOARD_RPC, ...LEGAL_PHONE_RPC } }, 6, 7],
];

for (const [world, opts, tripIdx, rowIdx] of WORLDS) {
for (const B of BUDGETS) {
  const [label, fn, args, user] = B;
  const tripBudget = B[tripIdx], rowBudget = B[rowIdx];
  test(`speed [${world}]: ${label} stays within ${tripBudget} trips and ${rowBudget.toLocaleString()} rows`, async () => {
    const c = counting(fn === 'annual' ? annualBook() : bigBook(), opts);
    await portalApi(c.db, user, fn, args, NOW);
    const { trips, rows } = c.stat();
    const advice = `\n  Before raising these numbers: can the database do the work instead?\n` +
      `  Ordering, limiting, filtering and counting all belong there. If the answer is genuinely\n` +
      `  no, raise them in the SAME commit so the cost is visible in the diff.`;
    assert.ok(trips <= tripBudget,
      `${label} took ${trips} round trips (budget ${tripBudget}).` + advice);
    assert.ok(rows <= rowBudget,
      `${label} read ${rows.toLocaleString()} rows (budget ${rowBudget.toLocaleString()}) in ${trips} trips.` +
      `\n  A filtered read is ONE trip and can still drag a whole table.` + advice);
  });
}
}

/* THE EXP.DEF WEEK IS ITS DAYS ADDED, so the real shape is two deck reads per day filed.
   "The weekly expected def report ain't summing right by officer for what they added up during the
   days in the week": the week used to be Monday's deck against the latest current one (three reads),
   which could not equal the daily reports it was meant to add up to. The table's row above stamps
   every deck 'FRI' (as the dashboard's rows need), so it reads two decks and the days with none cost
   one empty lookup each; THIS is the week as the live book has it, every day filed under its own
   weekday: ten deck reads, initial decks narrowed to two columns and current ones to fifteen,
   sequential. Portal only -- nothing on /api/upload or /api/call reads it. The month keeps its
   first-deck baseline: a month of decks is not a request's worth of reads. */
test('speed: the Exp.Def week with all five days filed stays within 13 trips and 5,500 rows, and the next open in the minute is nearly free', async () => {
  const t = bigBook();
  const wd = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  for (const r of t.defaulter_snapshots) { r.weekday = wd[new Date(r.snapshot_date + 'T12:00:00Z').getUTCDay()]; r.status = 'Defaulter'; r.days_elapsed = 3; r.disb_date = '2026-07-14'; }
  const c = counting(t, undefined);
  const d = await portalApi(c.db, ADMIN, 'expdfReport', { period: 'week' }, NOW);
  assert.equal(d.days.filter(x => x.measured).length, 5, 'all five days were read');
  const { trips, rows } = c.stat();            // measured 12 trips, 5,040 rows: ten deck reads of 500 and the small tables. It was 13
    // from 13 to 23 Nov 2026, while the live week's own TODAY iteration asked the all-time lookup (Part 71); that is gone (Part 136).
  assert.ok(trips <= 13, `the Exp.Def week took ${trips} round trips (budget 13).`);
  assert.ok(rows <= 5500, `the Exp.Def week read ${rows.toLocaleString()} rows (budget 5,500) in ${trips} trips.`);
  // The same week again inside the minute -- the card behind a leader's name, say -- reads no deck at all: the roster and the
  // week's calls and comments, the small ones.
  await portalApi(c.db, ADMIN, 'expdfReport', { period: 'week' }, NOW + 5000);
  const again = c.stat();
  assert.ok(again.trips - trips <= 6, `the second open took ${again.trips - trips} more trips (budget 6): the days must come from memory.`);
  assert.ok(again.rows - rows <= 200, `the second open read ${(again.rows - rows).toLocaleString()} more rows (budget 200).`);
});

/* THE RECOMMENDATIONS SCREEN (the owner, 12 Dec 2026, item 17; handbook Part 265): the teams-and-codes read every screen makes (kept in memory), the one Settings row of the weakness
   boxes (kept in memory), and ONE read of the recommendations table for the last ninety days, narrowed to the viewer's zones AT THE DATABASE and fetched whole because the training
   needs are counted over all of the window (the list shows the newest hundred). Four hundred entries is far more than a few designated staff log in ninety days. A portal screen:
   nothing on /api/upload or /api/call reads it. */
test('speed: the Recommendations screen costs the teams and codes, one Settings row and ONE read of the window, however many entries; a viewer with no zone reads no entries', async () => {
  const t = bigBook();
  for (const x of t.teams.slice(0, 3)) { x.zone = 'DAR EAST'; x.gmo = 'GMO ONE'; }
  t.recommendations = Array.from({ length: 400 }, (_, i) => ({ id: 'RC' + i, created_at: new Date(NOW - (i + 1) * 3600000).toISOString(), subject_kind: 'person', subject_id: 'S' + (i % 50),
    subject_name: 'STAFF ' + (i % 50), subject_role: 'Field Officer - ' + TEAMS[0], zone: i % 4 ? 'DAR EAST' : 'DAR WEST', team: TEAMS[0], weaknesses: ['Box one / Box one', 'Box two / Box two'], remarks: 'x',
    logged_by: 'LOGGER', logged_role: 'GMO', status: 'active' }));
  const c = counting(t, undefined);
  const r = await portalApi(c.db, ADMIN, 'recommMine', {}, NOW);
  const a = c.stat();
  assert.equal(r.totals.entries, 400, 'the needs and the totals count ALL of the window');
  assert.equal(r.entries.length, 100, 'the list shows the newest hundred');
  assert.ok(a.trips <= 5, `the Recommendations screen took ${a.trips} round trips (budget 5).`);          // measured 4: teams, codes, the Settings row, the window's entries
  assert.ok(a.rows <= 480, `the Recommendations screen read ${a.rows.toLocaleString()} rows (budget 480) in ${a.trips} trips.`);   // measured 441: 400 entries and the 41 small rows
  // a zone-limited viewer: the other zone's entries never leave the database
  const c2 = counting(t, undefined);
  const g = await portalApi(c2.db, { code: 'G1', name: 'GMO ONE', role: 'GMO', teams: [TEAMS[0]], tabs: ['recomm'] }, 'recommMine', {}, NOW);
  const b = c2.stat();
  assert.equal(g.totals.entries, 300, 'only the zone\'s three hundred');
  assert.ok(b.trips <= 5 && b.rows <= 380, `a zone's viewer: ${b.trips} trips and ${b.rows} rows (budget 5 and 380).`);   // measured 4 / 341
  assert.ok(b.rows < a.rows - 90, 'the zone is narrowed AT THE DATABASE: the hundred entries of the other zone were not downloaded');
  // a viewer whose teams carry no zone sees nothing, and the table is not read at all
  const c3 = counting(t, undefined);
  const z = await portalApi(c3.db, { code: 'G2', name: 'NO ZONE', role: 'MANAGER', teams: [TEAMS[10]], tabs: ['recomm'] }, 'recommMine', {}, NOW);
  assert.equal(z.noZone, true);
  assert.ok(c3.stat().trips <= 3 && c3.stat().rows <= 60, `no zone: ${c3.stat().trips} trips and ${c3.stat().rows} rows (budget 3 and 60): the table is not read.`);   // measured 3 / 41
});

/* THE BUNDLE REPORT (the owner, 12 Dec 2026, item 22; handbook Part 268): two portal screens, and nothing on /api/upload or /api/call reads either (test/bundle.test.mjs holds that). The ACCOUNTANTS'
   REPORT reads the teams and codes (kept in memory), ONE Settings row pair (kept in memory), the OPEN requests of the viewer's zones (any age) and the DECIDED ones of the last forty-five days (each ONE read,
   narrowed to the zones AT THE DATABASE, newest first) and ONE rollup of the call board, which every accountant shares for a minute: a second look in the next minute reads the two request lists and
   nothing else. THE REQUEST CARD on the Advance request screen reads, for a person on a registered phone, what an advance request reads to know who it is (the device's row, the registry row), the
   person's OPEN requests (a handful of rows) and their own latest fifteen. A request writes its one or two rows in ONE upsert; a decision reads one row and writes one, guarded by its status. Four
   hundred requests asked in a week is far more than a company of this size makes; five hundred rows sit in the table, a hundred of them decided long before the window. */
test('speed: the Bundle Report costs the teams and codes, one Settings read, the open requests and the window\'s decided ones (ONE read each, narrowed to the zone at the database) and ONE call-board rollup, however many requests; the next minute only the two request reads', async () => {
  const t = bigBook();
  t.teams.slice(0, 3).forEach(x => { x.zone = 'DAR EAST'; x.gmo = 'GMO ONE'; });
  t.teams.slice(3, 6).forEach(x => { x.zone = 'MBEYA'; x.gmo = 'GMO TWO'; });
  const req = (i, over = {}) => ({ id: 'B' + i, created_at: new Date(NOW - (i + 1) * 3600000).toISOString(), staff_id: 'S' + (i % 50), staff_name: 'STAFF ' + (i % 50), staff_role: 'Field Officer - ' + TEAMS[0],
    zone: i % 4 ? 'DAR EAST' : 'MBEYA', team: TEAMS[0], kind: i % 2 ? 'mb' : 'minutes', amount: 30, note: null, asked_by: 'TEAM01 · F.O', asked_role: 'FIELD OFFICER', status: 'open', auto: false, reject_reason: null,
    decided_by: null, decided_at: null, data_usage: null, top_app: null, top_app_mb: null, ...over });
  t.bundle_requests = [
    ...Array.from({ length: 100 }, (_, i) => req(i)),                                                                          // open
    ...Array.from({ length: 200 }, (_, i) => req(100 + i, { status: i % 3 ? 'served' : 'rejected', decided_by: 'ACCOUNTANT ONE', decided_at: new Date(NOW - i * 60000).toISOString() })),   // decided in the window
    ...Array.from({ length: 100 }, (_, i) => req(300 + i, { status: 'served', decided_by: 'ACCOUNTANT ONE', created_at: new Date(NOW - (50 + i) * 86400000).toISOString() })),   // decided long ago
  ];
  const ACCOUNTANT = { code: 'Z1', name: 'ACCOUNTANT ONE', role: 'ACCOUNTANT', teams: null, tabs: ['bundle'] };
  const board = { call_board_rollup: () => ({ w: Array.from({ length: 300 }, (_, i) => ({ name: 'STAFF ' + i, dials: 5, calls: 3, duration: 600, otherDuration: 60, portfolio: 4, nonPortfolio: 1, connected: 3, customers: 3 })), t: [] }) };
  const c = counting(t, { rpc: board });
  const r = await portalApi(c.db, ACCOUNTANT, 'bundleList', {}, NOW);
  const a = c.stat();
  assert.equal(r.rows.length, 300, 'the open ones and the decided ones of the window; the hundred decided long ago stay in the database');
  assert.ok(a.trips <= 7, `the Bundle Report took ${a.trips} round trips (budget 7).`);                 // measured 6: teams, codes, the Settings row, the open requests, the decided ones, the call board
  assert.ok(a.rows <= 380, `the Bundle Report read ${a.rows.toLocaleString()} rows (budget 380) in ${a.trips} trips.`);     // measured 341: the 300 requests, the 40 teams and the Settings read (the rollup is one answer, not rows)
  // a second accountant in the next minute: the board and the settings and the teams are kept; the two request lists are read again, and nothing else
  await portalApi(c.db, { ...ACCOUNTANT, code: 'Z2', name: 'ACCOUNTANT TWO' }, 'bundleList', {}, NOW + 5000);
  const again = c.stat();
  assert.ok(again.trips - a.trips <= 2, `the second accountant took ${again.trips - a.trips} more trips (budget 2): the board, the settings and the teams come from memory.`);
  assert.ok(again.rows - a.rows <= 300, `the second accountant read ${(again.rows - a.rows).toLocaleString()} more rows (budget 300).`);
  // a zone's accountant: the other zone's requests never leave the database
  const c2 = counting(t, { rpc: board });
  const z = await portalApi(c2.db, { code: 'Z3', name: 'ACCOUNTANT THREE', role: 'ACCOUNTANT', teams: [TEAMS[0]], tabs: ['bundle'] }, 'bundleList', {}, NOW);
  const b = c2.stat();
  assert.ok(z.rows.length > 200 && z.rows.length < 300 && z.rows.every(x => x.zone === 'DAR EAST'), 'only the zone\'s requests: ' + z.rows.length);
  assert.ok(b.trips <= 7 && b.rows < a.rows - 60, `a zone's accountant: ${b.trips} trips and ${b.rows} rows (budget 7, and under the whole company's ${a.rows} by the other zone's requests).`);   // measured 6 / 266: the zone's 225 requests
  // a viewer whose teams carry no zone: the table is not read at all
  const c3 = counting(t, { rpc: board });
  const nz = await portalApi(c3.db, { code: 'Z4', name: 'ACCOUNTANT FOUR', role: 'ACCOUNTANT', teams: [TEAMS[10]], tabs: ['bundle'] }, 'bundleList', {}, NOW);
  assert.equal(nz.noZone, true);
  assert.ok(c3.stat().trips <= 3 && c3.stat().rows <= 60, `no zone: ${c3.stat().trips} trips and ${c3.stat().rows} rows (budget 3 and 60): the table is not read.`);
});

/* THE BUNDLE REPORTS TAB'S USAGE (22 Dec 2026, handbook Part 271). It is CALL REPORTS' TAB under another name ("Use call report granted access for the bundle reports new tab": the owner), so it takes Call
   Reports' door and Call Reports' scope, the teams of the code: talk minutes and mobile data, and nothing is written. COST: ONE call-board rollup (asked for the viewer's teams only: never the heavy call
   rows) and ONE read of the month's requests that carry a reading, narrowed to the viewer's teams AT THE DATABASE (the older months and the requests that asked for minutes only never leave it). The usage
   reads no teams and no codes of its own: the door's kept read of the teams is every screen's. The whole answer is kept a minute for the same teams, so the next reader of them costs nothing. Nothing on
   /api/upload or /api/call. Three hundred readings of this month are fifty people six times over, spread over five teams; a hundred requests asked for minutes only, a hundred readings are of the month before.
   SINCE 24 DEC (handbook Part 316) a second read: the readings the phones send by themselves, one row a sign-in (here three hundred more people), narrowed the same way. The budgets rose by exactly
   those rows, with the read: the owner asked to see every phone's usage, and it is read once a minute for the same teams.
   SINCE 29 DEC (ledger A235) a third small read: the HOPE Calls sign-ins whose role reads ADMIN (a handful of rows, none in this made-up book), because the board's rows carry a name and no role and the
   owner wants the ADMIN out of the talk minutes ("admin away from minutes list too not just mb"). One trip more, for the same teams once a minute; nothing on the upload or the call door. */
test('speed: the Bundle Reports usage costs ONE call-board rollup and ONE read of the month\'s readings (narrowed to the viewer\'s teams at the database), however many requests; the next reader of the same teams in the minute reads nothing; a code that holds no team reads no request', async () => {
  const t = bigBook();
  const reading = (i, at) => ({ since: at - 20 * 86400000, until: at, total: 1000 + i, apps: [{ app: 'Chrome', pkg: 'com.c', mb: 600 + i }, { app: 'WhatsApp', pkg: 'com.w', mb: 400 }] });
  const req = (i, over = {}) => { const at = NOW - (i + 1) * 3600000, p = i % 50; return { id: 'U' + i, created_at: new Date(at).toISOString(), staff_id: 'S' + p, staff_name: 'STAFF ' + p, staff_role: 'Field Officer - ' + TEAMS[p % 5],
    zone: 'DAR EAST', team: TEAMS[p % 5], kind: 'mb', amount: 500, note: null, asked_by: TEAMS[p % 5] + ' \u00B7 F.O', asked_role: 'FIELD OFFICER', status: 'open', auto: false, reject_reason: null,
    decided_by: null, decided_at: null, data_usage: reading(i, at), top_app: 'Chrome', top_app_mb: 600, ...over }; };
  t.bundle_requests = [
    ...Array.from({ length: 300 }, (_, i) => req(i)),                                                                                                          // this month, with a reading
    ...Array.from({ length: 100 }, (_, i) => req(300 + i, { kind: 'minutes', data_usage: null, top_app: null, top_app_mb: null })),                           // asked for minutes only: no reading
    ...Array.from({ length: 100 }, (_, i) => req(400 + i, { created_at: new Date(Date.parse('2026-06-20T09:00:00Z') - i * 3600000).toISOString() })),          // the month before
  ];
  // three hundred phones that sent their own reading this month, sixty to a team; the first fifty are the people who asked, so one reading each stands
  t.phone_data_use = Array.from({ length: 300 }, (_, i) => { const at = NOW - (i + 1) * 60000; return { user_id: 'U' + i, created_at: new Date(at).toISOString(), staff_id: (i < 50 ? 'S' : 'P') + i, staff_name: (i < 50 ? 'STAFF ' : 'PHONE ') + i, staff_role: 'FIELD OFFICER', zone: 'DAR EAST', team: TEAMS[i % 5], data_usage: reading(i, at) }; });
  const asked = [];
  const board = { call_board_rollup: (store, a) => { asked.push(a.p_teams); return { w: Array.from({ length: 300 }, (_, i) => ({ name: 'STAFF ' + i, dials: 5, calls: 3, duration: 600, otherDuration: 60, portfolio: 4, nonPortfolio: 1, connected: 3, customers: 3 })), t: [] }; } };
  const READER = { code: 'Z1', name: 'READER ONE', role: 'GMO', teams: null, tabs: ['calls'] };
  const tables = c => { const seen = [], from = c.db.from; c.db.from = n => { seen.push(n); return from(n); }; return seen; };
  const c = counting(t, { rpc: board });
  const seen = tables(c);
  const r = await portalApi(c.db, READER, 'bundleUsage', {}, NOW);
  const a = c.stat();
  if (process.env.MEASURE_BUNDLE) console.log('MEASURED company viewer:', a.trips, 'trips', a.rows, 'rows');
  assert.equal(r.data.people.length, 300, 'three hundred people, the latest reading of each: ' + r.data.people.length);
  assert.equal(r.calls.rows.length, 300, 'the call board\'s three hundred people');
  assert.ok(a.trips <= 4, `the Bundle Reports usage took ${a.trips} round trips (budget 4).`);                       // measured 4: the call board, the month's requests with a reading, the phones' own readings, the ADMIN sign-ins (the door reads no teams for a viewer of every team)
  assert.ok(a.rows <= 640, `the Bundle Reports usage read ${a.rows.toLocaleString()} rows (budget 640) in ${a.trips} trips.`);   // measured 600: the 300 requests' readings of this month and the 300 phones' (the rollup is one answer, not rows)
  assert.equal(seen.filter(n => n === 'bundle_requests').length, 1, 'ONE read of the requests: ' + seen.join(','));
  assert.equal(seen.filter(n => n === 'phone_data_use').length, 1, 'ONE read of the phones\' own readings: ' + seen.join(','));
  assert.equal(seen.filter(n => n === 'call_users').length, 1, 'ONE read of the ADMIN sign-ins: ' + seen.join(','));
  assert.ok(!seen.includes('call_logs') && !seen.includes('advance_requests') && !seen.includes('staff_registry') && !seen.includes('access_codes'), 'never the call rows, the advance requests, the registry or the codes: ' + seen.join(','));
  assert.equal(asked.length, 1, 'ONE rollup'); assert.equal(asked[0], null, 'a viewer of every team asks the database for every team');
  // a second reader of the same teams in the next minute: the whole answer is kept
  const again = await portalApi(c.db, { ...READER, code: 'Z2', name: 'READER TWO' }, 'bundleUsage', {}, NOW + 5000);
  assert.deepEqual([c.stat().trips - a.trips, c.stat().rows - a.rows], [0, 0], `the second reader took ${c.stat().trips - a.trips} more trips and ${c.stat().rows - a.rows} more rows (budget 0 and 0): the answer comes from memory.`);
  assert.equal(again.data.people.length, 300);
  // a viewer of one team: the other teams' readings never leave the database, and the board is asked for that team alone
  const c2 = counting(t, { rpc: board });
  const seen2 = tables(c2);
  const z = await portalApi(c2.db, { code: 'Z3', name: 'READER THREE', role: 'GMO', teams: [TEAMS[0]], tabs: ['calls'] }, 'bundleUsage', {}, NOW);
  const b = c2.stat();
  if (process.env.MEASURE_BUNDLE) console.log('MEASURED one team\'s viewer:', b.trips, 'trips', b.rows, 'rows');
  assert.equal(z.data.people.length, 60, 'only the team\'s sixty people: ' + z.data.people.length);
  assert.ok(z.data.people.every(x => x.team === TEAMS[0]), 'and all of that team');
  assert.ok(b.trips <= 5 && b.rows <= 200 && b.rows < a.rows - 300, `a team's viewer: ${b.trips} trips and ${b.rows} rows (budget 5 and 200, and under the whole company's ${a.rows} by the other teams' readings).`);   // measured 4 / 160: the door's read of the teams, the board, and the team's sixty requests' and sixty phones' readings
  assert.equal(asked.length, 2, 'one more rollup');
  assert.ok(Array.isArray(asked[1]) && asked[1].includes(TEAMS[0]) && !asked[1].includes(TEAMS[1]), 'the viewer\'s team is what the database is asked for: ' + JSON.stringify(asked[1]));
  assert.equal(seen2.filter(n => n === 'bundle_requests').length, 1);
  assert.equal(seen2.filter(n => n === 'phone_data_use').length, 1);
  // a code that holds a list of no team at all: the table is not read and the board is not asked
  const c3 = counting(t, { rpc: board });
  const seen3 = tables(c3);
  const nz = await portalApi(c3.db, { code: 'Z4', name: 'READER FOUR', role: 'GMO', teams: [], tabs: ['calls'] }, 'bundleUsage', {}, NOW);
  assert.equal(nz.noTeam, true);
  assert.ok(!seen3.includes('bundle_requests') && asked.length === 2, 'no request read and no rollup asked: ' + seen3.join(','));
  assert.ok(c3.stat().rows <= 60, `no team: ${c3.stat().trips} trips and ${c3.stat().rows} rows (budget 60 rows: only the door's teams).`);
});

test('speed: the request card costs the device\'s two small reads (as an advance request pays them), the person\'s open requests and their own latest fifteen; a request is ONE write and a decision is one read and ONE guarded write', async () => {
  const t = bigBook();
  t.teams.slice(0, 3).forEach(x => { x.zone = 'DAR EAST'; x.gmo = 'GMO ONE'; });
  t.roles = [{ role: 'FIELD OFFICER', tabs: ['advreq'], approver_role: 'GMO' }];
  t.staff_registry = [{ id: 'S1', name: 'STAFF ONE', role: 'Field Officer - ' + TEAMS[0], zone: 'DAR EAST', status: 'Active' }];
  t.call_users = [{ user_id: 'U1', name: 'STAFF ONE', team: TEAMS[0], role: 'OFFICER', is_leader: false, device_id: 'dev1', phone: '711000111', staff_id: 'S1', active: true }];
  t.bundle_requests = Array.from({ length: 60 }, (_, i) => ({ id: 'B' + i, created_at: new Date(NOW - (i + 1) * 86400000).toISOString(), staff_id: 'S1', staff_name: 'STAFF ONE', staff_role: 'Field Officer - ' + TEAMS[0], zone: 'DAR EAST', team: TEAMS[0],
    kind: i % 2 ? 'mb' : 'minutes', amount: 30, note: null, asked_by: 'TEAM01 · F.O', asked_role: 'FIELD OFFICER', status: i === 1 ? 'open' : 'served', auto: false, reject_reason: null, decided_by: i === 1 ? null : 'ACCOUNTANT ONE',
    decided_at: null, data_usage: null, top_app: null, top_app_mb: null }));
  const FIELD = { code: 'TEAM01 CODE', name: 'TEAM01 · F.O', role: 'FIELD OFFICER', teams: [TEAMS[0]], tabs: ['advreq'], teamCode: true };
  const c = counting(t, undefined);
  const m = await portalApi(c.db, FIELD, 'bundleMine', { dev: 'dev1' }, NOW);
  const a = c.stat();
  assert.equal(m.who.id, 'S1'); assert.equal(m.mine.length, 15, 'the latest fifteen of sixty');
  assert.ok(a.trips <= 9, `the request card took ${a.trips} round trips (budget 9).`);            // measured 8: teams, codes, the Settings row, the device's row, the registry row (twice, as an advance request reads it), the open requests, the latest fifteen
  assert.ok(a.rows <= 80, `the request card read ${a.rows.toLocaleString()} rows (budget 80) in ${a.trips} trips.`);   // measured 57: the latest fifteen, the one open request, the 40 teams and the device's row
  const c2 = counting(t, undefined);
  await portalApi(c2.db, FIELD, 'bundleRequest', { dev: 'dev1', minutes: '30', sid: 'sp1' }, NOW);
  const w = c2.stat();
  assert.ok(w.trips <= 10, `a request took ${w.trips} round trips (budget 10).`);                // measured 9 trips and 43 rows: the card's reads without the latest fifteen, the one upsert, and the audit line
  assert.ok(w.rows <= 60, `a request read ${w.rows.toLocaleString()} rows (budget 60) in ${w.trips} trips.`);
  assert.equal(c2.db._dump('bundle_requests').length, 61, 'one row written, in one write');
  const ACCOUNTANT = { code: 'Z1', name: 'ACCOUNTANT ONE', role: 'ACCOUNTANT', teams: null, tabs: ['bundle'] };
  const c3 = counting(t, undefined);
  await portalApi(c3.db, ACCOUNTANT, 'bundleServe', { key: 'B1' }, NOW);
  const d = c3.stat();
  assert.ok(d.trips <= 6, `a decision took ${d.trips} round trips (budget 6).`);                  // measured 5 trips and 41 rows: teams, codes, the row, the guarded update, the audit line
  assert.ok(d.rows <= 50, `a decision read ${d.rows.toLocaleString()} rows (budget 50) in ${d.trips} trips.`);
});

/* THE PERFORMANCE WATCH (the owner, 12 Dec 2026, items 19 and 29; handbook Part 266): asked for only when the button on the Hope Admin tab is pressed, never when the tab opens. Cold, it reads each of
   the four finished weeks' facts exactly as the Points report does (the same kept answer: a week the report has just opened costs nothing here), one week after another, and two small tables of
   its own (the register of officers, who took up which role and when); a press in the next minute reads those two tables and nothing else. Three hundred officers, forty teams, five days of daily
   tasks for every officer in every week. A portal screen for the admin: nothing on /api/upload or /api/call reads it. */
test('speed: the Performance watch costs the Points report\'s reads for each of four weeks and two small tables, a press in the next minute only the two tables, and nothing is written', async () => {
  const t = bigBook();
  const WEEKS = ['2026-06-22', '2026-06-29', '2026-07-06', '2026-07-13'];
  t.teams.forEach((x, i) => { x.zone = 'DAR EAST'; x.manager = 'MANAGER ' + (i + 1); x.gmo = 'GMO ' + (1 + (i % 8)); x.opm = 'OPM ' + (1 + (i % 4)); });
  t.performance_records = WEEKS.flatMap(w => TEAMS.flatMap(tm => ['sales', 'collection', 'recovery'].map(metric => ({ period: 'week', period_start: w, metric, scope: 'team', name: tm, value: 80, basis: 100, pct: null }))));
  const officers = Array.from({ length: 300 }, (_, i) => 'OFFICER ' + i);
  t.call_users = officers.map(n => ({ user_id: 'U' + n, name: n, team: TEAMS[0], role: 'FIELD OFFICER', is_leader: false, active: true, registered_at: '2026-01-05T06:00:00Z' }));
  t.points_call_weeks = WEEKS.slice(0, 3).flatMap(w => officers.map(n => ({ week_start: w, name: n, team: TEAMS[0], pf_calls: 120, pf_dials: 140, talk_secs: 7200 })));
  t.team_holders = TEAMS.map((_, i) => ({ role: 'manager', name: 'MANAGER ' + (i + 1), from_date: '2025-01-05' }));
  const days = w => [0, 1, 2, 3, 4].map(k => new Date(Date.parse(w + 'T00:00:00Z') + k * 86400000).toISOString().slice(0, 10));
  t.checklist_entries = WEEKS.flatMap(w => days(w).flatMap(day => officers.map((n, i) => ({ day, weekday: 'Mon', code: 'C' + i, name: n, role: 'FIELD OFFICER', item_id: 'T1', activity: 'ACT', cutoff: '10:00',
    ticked_at: day + 'T08:00:00.000Z', late: false, photo: null, photo_bytes: 0, photo_at: null, created_at: day + 'T07:00:00.000Z' }))));
  t.followup_photos = [];
  const rpc = { call_board_rollup: () => ({ w: officers.map(n => ({ name: n, team: TEAMS[0], dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5 })), t: [], min: 5, pf: true }) };
  const c = counting(t, { rpc });
  const r = await portalApi(c.db, ADMIN, 'hopeAdminWatch', {}, NOW);
  const a = c.stat();
  assert.deepEqual(r.weeks, WEEKS, 'the four finished weeks');
  assert.equal(r.counts.byRole['FIELD OFFICER'].people, 300, 'every officer is counted'); assert.equal(r.counts.byRole.MANAGER.people, 40);
  assert.equal(r.rows.filter(x => x.role === 'FIELD OFFICER').length, 80, 'the lowest eighty officers are sent'); assert.deepEqual(r.cut, { 'FIELD OFFICER': 220 }, 'and the rest are counted and said');
  assert.equal(r.rows.filter(x => x.role === 'MANAGER').length, 40, 'every manager is sent');
  // +5 since 29 Dec (handbook Part 354): the early-collection sheets of the four weeks, read ONCE, and the corrections register (5 in this book, which has no totals function; fewer where the database has it).
  assert.ok(a.trips <= 36, `the cold press took ${a.trips} round trips (budget 36).`);          // the Points report's own reads for each of the four weeks, the register of officers and the holders, and one read of the locked weeks (handbook Part 352, addendum 2: a locked week is scored as it was locked, and then costs less)
  assert.ok(a.rows <= 9500, `the cold press read ${a.rows.toLocaleString()} rows (budget 9,500) in ${a.trips} trips.`);   // measured 8,961: 6,000 daily ticks (300 officers, five days, four weeks), the weeks' calls and the small tables
  // the same press again inside the minute: the register of officers and the holders, nothing else; the four weeks come from memory
  await portalApi(c.db, ADMIN, 'hopeAdminWatch', {}, NOW + 5000);
  const b = c.stat();
  assert.ok(b.trips - a.trips <= 3, `the second press took ${b.trips - a.trips} more trips (budget 3): the weeks must come from memory.`);   // measured 2
  assert.ok(b.rows - a.rows <= 400, `the second press read ${(b.rows - a.rows).toLocaleString()} more rows (budget 400).`);   // measured 340: the register of officers and the holders
});

/* THE PROMOTION RECOMMENDATIONS (the owner, 12 Dec 2026, item 21; handbook Part 267): the Hope Admin card asks for the cases when its button is pressed, never when the tab opens; the asked person's
   drawer asks for what is asked of them; the BELL carries one more read for everybody who rings it. Three hundred cases of forty teams in two zones, a few ratings each. A portal screen:
   nothing on /api/upload or /api/call reads it. */
test('speed: the promotion card costs the teams, the codes, the roles, the Settings row, ONE read of the open cases, ONE of the closed and ONE of the shown cases\' ratings, however many cases; the asked person\'s read is the cases and their own ratings; the bell pays one kept read', async () => {
  const t = bigBook();
  for (const x of t.teams.slice(0, 3)) { x.zone = 'DAR EAST'; x.gmo = 'GMO ONE'; }
  const uuid = i => '00000000-0000-4000-8000-' + String(i).padStart(12, '0');
  t.promotion_cases = Array.from({ length: 300 }, (_, i) => ({ id: uuid(i), created_at: new Date(NOW - (i + 1) * 3600000).toISOString(), staff_id: 'S' + i, staff_name: 'STAFF ' + i, staff_role: 'Field Officer - ' + TEAMS[0],
    zone: i % 4 ? 'DAR EAST' : 'DAR WEST', proposed_role: 'MANAGER', roles: ['GMO', 'MANAGER'], scale_max: 5, note: 'x', opened_by: 'ADMIN', opened_role: 'ADMIN', status: i < 20 ? 'open' : 'closed',
    outcome: i < 20 ? null : 'not_yet', outcome_note: null, closed_by: i < 20 ? null : 'ADMIN', closed_at: i < 20 ? null : new Date(NOW - (i + 1) * 3600000).toISOString() }));
  t.promotion_ratings = t.promotion_cases.flatMap(c => ['A', 'B', 'C'].map((k, j) => ({ case_id: c.id, rater_key: 'GMO|RATER ' + k, rater_name: 'RATER ' + k, rater_role: 'GMO', rating: 3 + (j % 3), comment: 'x', rated_at: c.created_at })));
  const c = counting(t, undefined);
  const r = await portalApi(c.db, ADMIN, 'promoAdminList', {}, NOW);
  const a = c.stat();
  assert.equal(r.cases.length, 60, 'the card shows the newest sixty'); assert.equal(r.open, 20); assert.equal(r.cut, 240);
  assert.ok(a.trips <= 8, `the promotion card took ${a.trips} round trips (budget 8).`);          // measured 7: teams, codes, the Settings row, the roles, the open cases, the closed ones, the shown cases' ratings
  assert.ok(a.rows <= 600, `the promotion card read ${a.rows.toLocaleString()} rows (budget 600) in ${a.trips} trips.`);   // measured 521: the 300 cases of the window, the 180 ratings of the sixty shown and the 41 small rows
  // a zone-limited viewer: the other zone's cases never leave the database
  const c2 = counting(t, undefined);
  const g = await portalApi(c2.db, { code: 'G1', name: 'GMO ONE', role: 'GMO', teams: [TEAMS[0]], tabs: ['hopeadmin'] }, 'promoAdminList', {}, NOW);
  const b = c2.stat();
  assert.ok(g.cases.every(x => x.zone === 'DAR EAST'), 'only the zone\'s own cases');
  assert.ok(b.trips <= 8 && b.rows <= 500, `a zone's viewer: ${b.trips} trips and ${b.rows} rows (budget 8 and 500).`);   // measured 7 / 446
  assert.ok(b.rows < a.rows - 50, 'the zone is narrowed AT THE DATABASE: the other zone\'s cases were not downloaded');
  // a viewer whose teams carry no zone sees nothing, and the tables are not read at all
  const c3 = counting(t, undefined);
  const z = await portalApi(c3.db, { code: 'G2', name: 'NO ZONE', role: 'MANAGER', teams: [TEAMS[10]], tabs: ['hopeadmin'] }, 'promoAdminList', {}, NOW);
  assert.equal(z.noZone, true);
  assert.ok(c3.stat().trips <= 5 && c3.stat().rows <= 60, `no zone: ${c3.stat().trips} trips and ${c3.stat().rows} rows (budget 5 and 60): the cases are not read.`);   // measured 4 / 41
  // one case in full: the case, its ratings, the teams: no scan of the others
  const c4 = counting(t, undefined);
  await portalApi(c4.db, ADMIN, 'promoAdminDetail', { key: uuid(3) }, NOW);
  assert.ok(c4.stat().trips <= 5 && c4.stat().rows <= 60, `one case in full: ${c4.stat().trips} trips and ${c4.stat().rows} rows (budget 5 and 60).`);   // measured 4 / 43: the teams, the codes, the case and its ratings
  // the asked person: the open cases, their own link, their own ratings of the cases asked of them
  const c5 = counting(t, undefined);
  const m = await portalApi(c5.db, { code: 'R1', name: 'RATER A', role: 'GMO', teams: null, tabs: [] }, 'promoMine', {}, NOW);
  assert.equal(m.cases.length, 20, 'the open cases that ask their role');
  assert.ok(c5.stat().trips <= 4 && c5.stat().rows <= 60, `the asked person's read: ${c5.stat().trips} trips and ${c5.stat().rows} rows (budget 4 and 60).`);   // measured 3 / 40: the open cases, their own link, their own ratings of the twenty
  // the bell: ONE read of the open cases for the whole process, kept for fifteen seconds, whoever rings it
  const c6 = counting(t, undefined);
  let caseReads = 0;
  const from6 = c6.db.from;
  c6.db.from = n => { if (n === 'promotion_cases') caseReads++; return from6(n); };
  const bell = await portalApi(c6.db, { code: 'R1', name: 'RATER A', role: 'GMO', teams: null, tabs: [] }, 'notifications', {}, NOW);
  assert.equal(bell.items.filter(x => x.kind === 'promo').length, 10, 'at most ten promotion items on the bell');
  assert.equal(caseReads, 1, 'the first ring reads the open cases once');
  const cold = c6.stat();
  await portalApi(c6.db, { code: 'R2', name: 'RATER B', role: 'GMO', teams: null, tabs: [] }, 'notifications', {}, NOW + 5000);
  assert.equal(caseReads, 1, 'a second person\'s ring inside the fifteen seconds reads them from memory: shared by the whole process');
  assert.ok(c6.stat().rows - cold.rows <= 160, `a second person's bell read ${c6.stat().rows - cold.rows} more rows (budget 160); measured 120, none of them the cases'.`);
  await portalApi(c6.db, { code: 'R1', name: 'RATER A', role: 'GMO', teams: null, tabs: [] }, 'notifications', {}, NOW + 20000);
  assert.equal(caseReads, 2, 'and once the fifteen seconds are over it reads them again');
});

/* THE ANNUAL REPORT, WARM. The cold budget above is a year nobody has opened: every finished
   month's ledger is filled and STORED on that first open. The second open -- a minute later, the
   answer cache expired -- reads the stamps, the registry, the year's sales, the adjustments, the
   two summaries and each stored month's ledger row, and fills only the live week. That is what
   a year costs on every open after the first, and it must stay flat however many months the
   year has gathered: a month that is finished never costs a slice again. */
test('speed: the annual report, warm -- a year whose ledgers are stored costs the stamps, the sales and the live week', async () => {
  const c = counting(annualBook(), { rpc: { ...SNAPSHOT_TOTALS_RPC, ...LOAN_STAGE_RPC, ...STORAGE_USAGE_RPC, ...LOAN_TOTALS_RPC, ...LOAN_MONTH_RPC } });
  await portalApi(c.db, ADMIN, 'annual', { year: 2026 }, NOW);
  const cold = c.stat();
  await portalApi(c.db, ADMIN, 'annual', { year: 2026 }, NOW + 61000);
  const trips = c.stat().trips - cold.trips, rows = c.stat().rows - cold.rows;
  assert.ok(trips <= 9, `the warm annual report took ${trips} round trips (budget 9) -- a finished month must never cost a slice again.`);
  /* The live week's team-day totals, the year's team-months of sales, and the leader history's ~1,840
     stretches (trips stay at 9; rows 700 -> 2,600 for RUN-ME-050): never a customer row. */
  assert.ok(rows <= 2600, `the warm annual report read ${rows} rows (budget 2,600).`);
});

/* A CODE LIMITED TO NAMED TEAMS OPENS THE ANNUAL REPORT (the owner, 22 Dec 2026: "will his annual report data and ppt be of their access only?"; handbook Part 273).
   Its answer is the answer of a book that holds only its teams (annualppt.test.mjs proves that against an oracle). THE COST of getting there is one thing: the stamped months
   are filed under the WORKBOOK'S spelling, which is not always the registry's (a case, a stray blank, another dash), so a limited code cannot ask for its teams by name; it
   asks first for the year's stamped spellings, ONE column (~1,100 rows a year on the live book, two pages of the 1,000-row ceiling), and then for the rows of the spellings
   that are its own. An ALL-teams code reads the year in one go, as before. The report is a portal screen: nothing on /api/upload or /api/call reads it. This book stamps all
   forty teams for Jan-Jul 2026 and 2025, half of them in lower case, so the spelling path is really taken; measured below, ceilings with a little headroom; and NO other team's
   FIGURES are read (a read that carries more than the team name is a figure). */
for (const [world, opts] of WORLDS) {
  test(`speed [${world}]: the annual report for a code limited to two teams reads its own stamped months in two small steps, and no other team's figures`, async () => {
    const book = () => {
      const t = annualBook();
      t.team_months = [];
      TEAMS.forEach((team, n) => {
        const filed = n % 2 ? team : team.toLowerCase();      // the sheet's spelling is not always the registry's
        for (let m = 1; m <= 7; m++) t.team_months.push({ team: filed, ym: '2026-' + String(m).padStart(2, '0'), source: 'sheet', expected: 10000000 + n * 100000, collected: 8500000, uncollected: 1500000, ecol_pct: 70 + (n % 20), recovered: 600000 });
        t.team_months.push({ team: filed, ym: '2025', source: 'sheet', col_pct: 88 + (n % 10), total_def: 20000000 + n * 1000000, par_pct: 4 + (n % 9), gmo: 'GMO ' + (n % 5) });
      });
      return t;
    };
    const LIMITED2 = { code: 'N', name: 'ANNUAL LIMITED', role: 'GMO', teams: [TEAMS[0], TEAMS[1]], tabs: ['annual'] };
    const c = counting(book(), opts);
    const stampReads = [];
    const spy = q => new Proxy(q, { get(o, p2) {
      if (p2 === 'then') return (res, rej) => o.then(r => { stampReads.push(r.data || []); return res(r); }, rej);
      const v = o[p2];
      return typeof v === 'function' ? (...a) => { const out = v.apply(o, a); return out && typeof out.then === 'function' ? spy(out) : out; } : v;
    } });
    const db = { from: n => (n === 'team_months' ? spy(c.db.from(n)) : c.db.from(n)), rpc: (n, a) => c.db.rpc(n, a), _dump: n => c.db._dump(n) };
    const r = await portalApi(db, LIMITED2, 'annual', { year: 2026 }, NOW);
    assert.ok(r && Array.isArray(r.teams) && r.teams.length === 2, 'the answer holds the two teams of the code and nobody else');
    const own = new Set(TEAMS.slice(0, 2).map(x => x.toUpperCase()));
    let figuresOfOthers = 0, nameOnly = 0;
    for (const page of stampReads) for (const row of page) {
      const keys = Object.keys(row);
      if (keys.length === 1 && keys[0] === 'team') { nameOnly++; continue; }       // the spelling step: the name and nothing else
      if (!own.has(String(row.team).trim().toUpperCase())) figuresOfOthers++;
    }
    assert.equal(figuresOfOthers, 0, `a limited code was handed ${figuresOfOthers} stamped rows of other teams' figures.`);
    assert.ok(nameOnly >= 280 && nameOnly <= 360, `the spelling step read ${nameOnly} one-column rows (expected about 320: the year's stamped months of all forty teams).`);
    const { trips, rows } = c.stat();
    // Measured: 9 trips / 436 rows un-migrated, 8 / 338 migrated (the 280 are the spelling step's one-column names); a trip of headroom each.
    const TRIPS = world === 'migration not run yet' ? 10 : 9, ROWS = world === 'migration not run yet' ? 480 : 380;
    assert.ok(trips <= TRIPS, `the limited annual report took ${trips} round trips (budget ${TRIPS}).`);
    assert.ok(rows <= ROWS, `the limited annual report read ${rows.toLocaleString()} rows (budget ${ROWS.toLocaleString()}) in ${trips} trips.`);
  });
}

/* THE ONE-TIME LOAD of the workbooks' leaders (the first admin to open the tab, once, ever): the
   stretches go up in chunks of 500 with ignoreDuplicates, plus the flag, and nothing else. It must
   stay a handful of writes -- never a write per stretch -- and a second open must not repeat it. */
test('speed: loading the workbooks\' leaders is a few chunked writes, once', async () => {
  // The same first open twice, on a book that has the history and on one that has not: the
  // difference is the load, and nothing else may be in it.
  const have = counting(annualBook());
  await portalApi(have.db, ADMIN, 'annual', { year: 2026 }, NOW);
  const t = bigBook();
  const c = counting(t);
  await portalApi(c.db, ADMIN, 'annual', { year: 2026 }, NOW);
  const rowsLoaded = c.db._dump('team_holders').length;
  assert.ok(rowsLoaded > 1500, 'the workbooks\' leaders were loaded');
  const extra = c.stat().trips - have.stat().trips;
  // 4 chunked writes of 500, the flag read and write, and the one extra read of the loaded history.
  assert.ok(extra <= 9, `loading took ${extra} extra round trips (budget 9): ${Math.ceil(rowsLoaded / 500)} chunked writes and the flag, never a write per stretch.`);
  await portalApi(c.db, ADMIN, 'annual', { year: 2026 }, NOW + 61000);
  assert.equal(c.db._dump('team_holders').length, rowsLoaded, 'the second open loads nothing');
});

/* THE PHONE IS THE WORST CONNECTION IN THE COMPANY, so its budgets are the tightest. Every one
   of these is a field officer standing in the sun on mobile data. */
const PHONE = [
  /* 12 -> 7: this was carrying roughly double the real headroom with no comment explaining it,
     while the dedicated test below ("opening the app is one wait, not ten") already holds the
     same call to 6 trips. Real measured cost is 5; 7 leaves one trip of headroom above that,
     matching how tightly neighbouring rows like "Calls: today list" are set, and stops a
     regression to, say, 8-11 trips from silently passing this looser guard while the tighter
     dedicated test (correctly) catches it. */
  ['Calls: boot',        'api_callBoot',          ['DEV1'], 7,  5000],
  /* One trip tighter since the OFFICER/LEADER short-circuit: a plain handset no longer pays
     a settings read per list load to ask what the PMO role is called. Moved DOWN on purpose --
     a budget that quietly grows back is the failure this file exists to stop. */
  ['Calls: today list',  'api_callList',          ['DEV1', 'today'], 9, 6000],
  ['Calls: defaulters',  'api_callList',          ['DEV1', 'defaulters'], 9, 6000],
  /* 6 -> 4 ON 2026-10-18, tightened as the customer's pinned point is added. The point is ONE keyed
     read run beside the history and the complaints (db/RUN-ME-2026-10-18b-location-party.sql),
     so a card now takes four trips (device, history, complaints, point), up from three. The old
     ceiling of six hid that: it had three trips of slack, which is exactly where a fifth read
     would have gone unnoticed. Rule 1, counted and written down in call-core.js beside comments.
     4 -> 5 ON 2026-12-14 (handbook Part 221): the follow-up photo list rides on this SAME request
     as a fourth parallel read, beside the history, the complaints and the location (db/RUN-ME-106)
     -- "nothing is added to a list, the sync or the boot" (CLAUDE.md section 1) is kept by NOT
     making a photo list a request of its own; this is the one trip it costs instead, written down
     here as that trip, not left to grow the ceiling by accident later.
     5 -> 4 ON 2026-12-20 (handbook Part 243): the pictures left the phone's sheet ("Photos capturing
     in customer cards shouldn't be there unless the card has been opened from / during imprest
     filling" -- the owner, 19 Dec 2026), so the fourth parallel read is gone and the ceiling comes
     back down with it: device, history, complaints, point. */
  ['Calls: one customer\'s comments', 'api_callComments', ['DEV1', 'R1'], 4, 200],
  /* THE SEARCH BOX'S REACH INTO THE BOOK (api_callFind): an officer-initiated request after a pause in
     typing, never on sync, boot or a list. The book the officer works comes off the phone index sync
     keeps warm; this fixture measures it COLD -- 12 trips, of which the five of the index rebuild are
     ones sync would otherwise pay, and two are the scope reads cached a minute per instance -- plus
     ONE read of `loans` narrowed at the database to the handset's teams and 25 rows. Warm it is the
     device, the scope, the two stamps and that one read. Rule 1, counted. */
  ['Calls: find a customer', 'api_callFind', ['DEV1', 'JUMA'], 12, 30000],
  /* ...AND WHEN THE SEARCH FINDS SOMEBODY THE FOLLOW-UP REGISTER NAMES, ONE MORE (24 Nov 2026, handbook Part 145): the register is asked
     about the few it found, by its primary key (25 rows at most), so that a customer who owes comes back with the Def tab's own
     figures and one who has left the defaulters file is not called a defaulter ("people are reporting some customer cards ...
     Not showing arreas"). 13 trips cold: the 12 above and that read; it goes out while the loans read is still on its way.
     A search that finds nobody of the register (the row above) does not make it. Rule 1, counted and written down in
     call-core.js beside find. */
  /* 13 -> 14 (2026-11-29, handbook Part 173): when the search finds a customer the REGISTER names, the demand-notice mark is read beside the register's own read
     (the one set of REFs that have a notice, kept five minutes for the whole process and shared by every handset and every list: notice-marks.js). Cold, it is one more
     trip; warm, none. A search that finds nobody of the register (the row above) does not start it. It is awaited for at most 300 ms and a search that cannot have it goes
     out unmarked and says so. Rule 1, counted and written down in call-core.js beside find. */
  /* 14 -> 15 (2026-11-30, handbook Part 179): the circled 18. When the search finds a customer the REGISTER names, the set of REFs in Extra followup is asked of ONE database function
     (db/RUN-ME-096; extra-marks.js), once for the whole process and kept half an hour, shared by every handset and every list, started at the same moment as the d's set and awaited in the same
     300 ms. Cold it is one more trip; warm, none; where the function is not installed it is one cheap failed call every five minutes for the process. A search that finds nobody of the
     register does not start it. Rule 1, counted and written down in call-core.js beside find and in extra-marks.js. */
  ['Calls: find a customer the register names', 'api_callFind', ['DEV1', 'C19'], 15, 30000],
  /* The phone's search index. It used to read EVERY comment ever written to find the few
     hundred carrying a replacement phone number -- the portal's copy of this was fixed weeks
     ago and the phone's was not, which is why the app felt slower than the portal on the same
     data. */
  ['Calls: sync / search index', 'api_callSync',
    ['DEV1', [{ phone: '0712000001', date: '2026-07-24', ts: 1, duration: 60, outcome: 'CONNECTED' }]],
    20, 30000],
  /* THE PHONE'S SUMMARY STRIP, WHICH HAD NO BUDGET AT ALL, AND COSTS THIRTY TRIPS.
     Adding the Iliyonasia read is what made me measure it, and the number is worth writing
     down plainly rather than burying: TWENTY-NINE before this change, THIRTY after. ONE of
     those thirty is mine. The other twenty-nine were already there with nothing watching them.

     The bar shows TWO collection figures -- today's, out of buildDashboard, and the week's,
     which is its own read -- and both take the register, because a bar that contradicts itself
     in front of three hundred officers is worse than the fault being fixed. That is two
     callers and one trip: the register is read whole and memoised per database client, so the
     second caller pays nothing. Behind that sit summaryCache with its single flight and
     cachedAnswer, both of which exist because forty handsets on a scope used to run this side
     by side -- so thirty trips is thirty per scope per refresh, not thirty per officer.

     A number that goes UP here is a number to argue about before it ships, not after.

     It went to 31 for one afternoon: the strip was widened to the teams the SHEET gives a
     leader, to match the commission board. That was the wrong way round -- "the teams i set
     in access codes are the ones correct" -- so the strip reads the handset's own scope again
     and the PORTAL was brought to the codes instead (readTeamsAll). Back to 30.

     30 -> 31 ON 2026-09-08, AND THE ONE TRIP IS THE TEAMS TABLE, READ FOR THE SCOPE. "Some
     users i assigned tunduru to e.g Catherine PMO Collection ... aint seeing it": a handset's
     scope reached the database in capitals (TUNDURU) and the book is filed as the registry
     spells it (Tunduru), so the strip showed her zeros. The scope is now resolved against the
     teams table at the door (registrySpellings), and the strip is the one phone screen that
     reads no teams anywhere else, so it cannot share the read -- the lists, sync and the bell
     all find it warm. Memoised fifteen seconds per instance and shared by every handset on it,
     and the strip itself is kept two minutes per scope, so in the field it is one small read
     per instance per quarter-minute, not one per officer. Could the database do it instead?
     Only by comparing team names without regard to case inside the totals functions, which
     is a migration to every one of them; this is one indexed read of eighty rows. */
  /* +1 trip (2026-09-21): recovery_standing inside buildDashboard, behind its per-scope
     per-minute cache -- forty handsets on a scope ask once. Rule 1, counted and written down:
     it replaces the pairing arithmetic, and a missing function costs one round trip and
     falls back to that arithmetic with a note. */
  /* 32 -> 31 (2026-11-23, handbook Part 136): the strip's Exp.Def figure is the phone's own Exp.Def list, which no longer asks the
     all-time lookup (db.rpc('defaulter_ghost_rows')): the one statement on this path that timed out, with up to 800 ms of budget. */
  /* 31 -> 32 (2026-11-30, handbook Part 176): THE PHONE'S T.DEF IS THE DASHBOARD'S OWN FIGURE (the strip is buildDashboard), so when the
     confirmed write-offs leave a team's total ("the team should count 98m") the phone's T.DEF must read 98m too: two answers that can
     disagree on a wall in front of the company is the one thing this strip is built not to do. RULE 1, COUNTED: ONE more call
     (writeoff_cells, db/RUN-ME-095) in the dashboard's own wave, inside ADJ_BUDGET_MS (1.5 s: past it the strip is built from the decks,
     as before); the strip is kept two minutes for each scope and the cells a minute for each server, so forty handsets still cost one such call
     a minute, not forty; and until an admin confirms a write-off the function reads one small table and no deck row. Nothing on an
     upload. The Exp.Def list, the bell and the sync do not read it (leftOut: false). */
  ['Calls: daily summary', 'api_callDailySummary', ['DEV1'], 32, 40000],
  /* THE PHONE'S OWN EXP.DEF LIST, WHICH NEVER HAD A BUDGET (noted in #697, and left). Measured 11 trips and 107 rows on this book:
     the device and its scope, the day's called numbers, then the list itself -- two one-row reads that say which files the day has,
     the teams, the rotation's settings and the day's own two files (expdfCore). It was 12 with the all-time lookup. A ceiling. */
  /* 11 -> 12 (2026-11-29, handbook Part 173): the demand-notice mark. The Exp.Def list is a list of defaulters, so it is marked from the ONE set of REFs that have a notice
     (notice-marks.js): read once for the whole process, kept five minutes, shared by every handset and every list, started beside the rotation's own reads and awaited for at
     most 300 ms. Cold it is one more trip; warm, none (the notice-marks and call tests count that). Leo and Kesho for everybody but a collection officer never start it and
     cost what they cost. Rule 1, counted and written down in call-core.js beside list. */
  /* 12 -> 13 (2026-11-30, handbook Part 179): the circled 18. The Exp.Def list is a list of defaulters, so it is marked from the ONE set of REFs in Extra followup (extra-marks.js, db/RUN-ME-096):
     one call of one database function, once for the whole process, kept half an hour, shared by every handset and every list, started beside the rotation's own reads (and beside the d's
     set) and awaited in the same 300 ms. Cold it is one more trip; warm, none (the extra-marks and call tests count that). Leo and Kesho for everybody but a collection officer never start
     it. Rule 1, counted and written down in call-core.js beside list. */
  ['Calls: Exp.Def list', 'api_callList', ['DEV1', 'expdf'], 13, 200],
  ['Calls: Exp.Def list (team)', 'api_callList', ['DEV1', 'expdf', 'team'], 13, 200],
  /* A COLLECTION OFFICER'S LEO AND KESHO (the second reader of the circled 18, 30 Nov, handbook Part 179 addendum 3): the near-wins ride on this officer's own list, so it reads the role's
     limits (one settings read), the register's defaulters one count from done, and starts BOTH marks' sets beside that read: the d's (one read of one column of the notices) and the 18's
     (one call of one database function), each once for the whole process and awaited for at most 300 ms between them. The rows above never covered it: they are a plain OFFICER's
     handset, which is narrowed by nothing and starts no mark on Leo. MEASURED, not guessed (cold, on this book): 12 trips and 191 rows on Leo, 12 and 141 on Kesho, against 8 trips and 141 rows for a PLAIN officer's Leo. The four more are the role's limits (one
     settings read), the register's near-wins (one read) and the two marks' sets (the d's one read, the 18's one call: a warm process pays neither, and test/extra-marks-phone.test.mjs and
     test/notice-marks-phone.test.mjs count that). A ceiling of 12 and 250 rows: a third mark's read, or a read of the book for each row, fails it. Rule 1, counted and written down in call-core.js beside list. */
  ['Calls: Leo (a collection officer)',   'api_callList', ['DEV1', 'today'],    12, 250, { role: 'PMO COLLECTION' }],
  ['Calls: Kesho (a collection officer)', 'api_callList', ['DEV1', 'tomorrow'], 12, 250, { role: 'PMO COLLECTION' }],
  ['Calls: the bell',    'api_callNotifications', ['DEV1'], 6,    200],
  /* THE OFFICER'S POSITION (db/RUN-ME-2026-10-17-call-locations.sql): its OWN request, sent by the page
     at most every five minutes while the app is on screen -- never inside sync, boot or a list.
     Rule 1, counted and written down: ONE trip, an UPDATE of the row holding this device id. It
     reads nothing, because the device id is already the credential every call here rests on. */
  ['Calls: location beat', 'api_callBeat', ['DEV1', { lat: -6.7924, lng: 39.2083, locAcc: 22, locAt: 0 }], 1, 10],
  /* THE TURN OF THE WEEK (handbook Part 335; api/_lib/lost-phone.js): the page asks this before it signs a handset out on the first opening
     after a Friday -- its OWN request, once a week for each signed-in handset (and once for a handset that has never signed in, before its
     registration screen), never inside sync, boot, a list or the ping. Rule 1, counted
     and written down in call-core.js beside callWeek: ONE trip, the row holding this device id, and nothing else. The reason for it: without
     the question a phone marked lost was signed out with all the rest, which stops the app reporting where it is. MEASURED on this book: 1 trip
     and 1 row. A ceiling of 1 and 1: a second read here (a settings row, the teams, the access codes) fails it. */
  ['Calls: the week\'s question', 'api_callWeek', ['DEV1'], 1, 1],
  /* THE CUSTOMER'S POINT (db/RUN-ME-2026-10-18b-location-party.sql), pressed Location on a card:
     its OWN request, a few a day per officer, never inside sync, boot or a list. Rule 1, counted
     and written down: the device lookup every call here makes, the team scope (the registry read
     is cached a minute per instance, so only the first of a minute pays it), one keyed read of
     the point already on file, one upsert. The ref and team are the card's own. */
  ['Calls: pin a customer', 'api_callCustPin', ['DEV1', { ref: 'R1', team: TEAMS[0], name: 'MTEJA', lat: -6.7924, lng: 39.2083, acc: 12 }], 4, 200],
  /* (The row that stood here until Part 185 was HOPE Live's: the wall display worked out the WHOLE dashboard at this door, 36 trips and
     up to 60,000 rows cold, for a code with no sign-in. The display and its door are removed; the same six figures are the phone strip's,
     budgeted above as "Calls: daily summary". The removed door's last answer reads nothing: test/call.test.mjs holds that.) */
];

for (const [label, fn, args, tripBudget, rowBudget, opts] of PHONE) {
  test(`speed: ${label} stays within ${tripBudget} trips and ${rowBudget.toLocaleString()} rows`, async () => {
    const t = bigBook();
    t.call_users.push({ user_id: 'U1', name: 'JUMA G', team: TEAMS[0], role: (opts && opts.role) || 'OFFICER',
      device_id: 'DEV1', active: true });
    t.teams = t.teams.map(x => (x.team === TEAMS[0] ? { ...x, team_code: 'TEAM01' } : x));
    const c = counting(t);
    await callApi(c.db, fn, args, NOW);
    const { trips, rows } = c.stat();
    const advice = `\n  This one runs on a PHONE, on mobile data. Ask the database to do more before\n` +
      `  asking the handset to wait longer.`;
    assert.ok(trips <= tripBudget, `${label} took ${trips} round trips (budget ${tripBudget}).` + advice);
    assert.ok(rows <= rowBudget,
      `${label} read ${rows.toLocaleString()} rows (budget ${rowBudget.toLocaleString()}) in ${trips} trips.` + advice);
  });
}

/* THE EXTRA FOLLOWUP CHECKLIST ON THE PHONE'S SHEET (handbook Part 180; the owner, 30 Nov 2026: "Why 18+ has no extra followup").
   Five requests of the call door, each an officer's own TAP on the checklist card of a sheet whose row wears the circled 18 -- never inside sync, boot, a list, the bell, a customer's
   history or the search (test/call-extra.test.mjs counts that nothing else touches the checklist's tables). Each spends the device lookup every call makes, the team scope (the registry read, kept
   a minute for each process, so only the first of a minute pays it) and the portal's own staff function's small reads by key: the newest deck's date, the customer's deck row, the case, the
   paper names. A save adds the write and the answer's own look at the case; a paper is one insert (and the look at the papers before it); opening a paper reads that one row.
   Measured on this book (40 teams, 500 defaulters a day for seven days, 2,000 register rows), in trips / rows: the first tap of a process 5 / 42 (the 40 rows are the registry of teams, the
   scope's own read), a warm one 4 / 2; a save 10 / 4 (the write, the look at the case before it and the answer's own look); a paper added 5 / 2; a paper opened 3 / 2; a paper taken off 6 / 2.
   The ceilings below leave one trip of headroom, as the neighbouring rows do. A ceiling, not a target. */
test('speed: the checklist on the phone is its own request of a few small reads by key, and a paper is one row', async () => {
  const t = bigBook();
  t.call_users.push({ user_id: 'U1', name: 'JUMA G', team: TEAMS[0], role: 'OFFICER', device_id: 'DEV1', active: true });
  t.teams = t.teams.map(x => (x.team === TEAMS[0] ? { ...x, team_code: 'TEAM01' } : x));
  for (const r of t.defaulter_snapshots) if (r.ref === 'R0') { r.chronic_date = '2025-01-01'; r.full_name = 'MTEJA R0'; r.status = 'Chronic'; }   // one OLD customer of TEAM01 on every deck
  t.writeoff_cases = []; t.writeoff_files = []; t.audit_log = [];
  _clearWidgetCache();
  const c = counting(t);
  const ID = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
  const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1'), Buffer.alloc(40, 7)]).toString('base64');
  let last = { trips: 0, rows: 0 };
  const step = async (fn, args) => {
    const out = await callApi(c.db, fn, ['DEV1', args], NOW);
    const now = c.stat(), d = { trips: now.trips - last.trips, rows: now.rows - last.rows };
    last = now;
    return { out, ...d };
  };
  const first = await step('api_callExtraCase', { ref: 'R0' });
  assert.equal(first.out.candidate, true, 'the fixture\'s old customer is a candidate');
  const warm = await step('api_callExtraCase', { ref: 'R0' });
  const save = await step('api_callExtraSave', { ref: 'R0', reasons: [1, 3], comment: 'Amefariki.' });
  assert.equal(save.out.case, true);
  const add = await step('api_callExtraFileAdd', { ref: 'R0', id: ID, name: 'cheti.jpg', mime: 'image/jpeg', data: JPEG });
  assert.equal(add.out.files.length, 1);
  const open = await step('api_callExtraFile', { id: ID });
  assert.equal(open.out.data, JPEG);
  const remove = await step('api_callExtraFileRemove', { id: ID });
  assert.deepEqual(remove.out.files, []);
  const line = `case ${first.trips}/${first.rows} cold, ${warm.trips}/${warm.rows} warm; save ${save.trips}/${save.rows}; add ${add.trips}/${add.rows}; open ${open.trips}/${open.rows}; remove ${remove.trips}/${remove.rows} (trips/rows)`;
  const advice = `\n  This one runs on a PHONE, on mobile data, and is the officer's own tap. Ask the database to do more before asking the handset to wait longer.\n  Measured: ${line}`;
  assert.ok(first.trips <= 6 && warm.trips <= 5, `the first tap took ${first.trips} trips and a warm one ${warm.trips} (ceilings 6 and 5).` + advice);
  assert.ok(first.rows <= 60 && warm.rows <= 10, `the case read ${first.rows} / ${warm.rows} rows (ceilings 60 cold, the registry of teams among them, and 10 warm: a customer, a case, its papers' names).` + advice);
  assert.ok(save.trips <= 11, `a save took ${save.trips} trips (ceiling 11).` + advice);
  assert.ok(add.trips <= 6 && open.trips <= 4 && remove.trips <= 7, `a paper took too many trips.` + advice);
  assert.ok(save.rows <= 10 && add.rows <= 10 && open.rows <= 10 && remove.rows <= 10, `a write read too many rows.` + advice);
  console.log('  [speed] the checklist on the phone: ' + line);
});

/* THE POINTS UNDER THE STARS (handbook Part 287; the owner, 22 Dec 2026: "At opening the star reating details - points update should show there too"). One request of the call door, the officer's own
   tap on their stars -- never a boot, a sync, a list or the bell. It reads the device, the registry of teams (kept), their OWN calls of this week by user id (only calls to customers' numbers come
   over), their OWN ticked tasks by name, their call_users rows, the week's follow-up visits (company-wide and small: kept a minute for everyone) and the settings. Never another officer's calls:
   this book holds 5,000 of them in the week, and the row ceiling is what keeps them out.
   Measured on this book: 9 trips / 498 rows on the first tap (450 of them the officer's own calls), 1 / 1 on a second within a minute. A ceiling, not a target. */
test('speed: the points under the stars read the person\'s own week and nothing of the company\'s', async () => {
  const t = bigBook();
  t.call_users.push({ user_id: 'U1', name: 'PILI G', team: TEAMS[0], role: 'OFFICER', device_id: 'DEV1', active: true });
  const days = ['2026-07-20', '2026-07-21', '2026-07-22', '2026-07-23', '2026-07-24'];
  const call = (id, uid, officer, day, n, portfolio) => ({ id, user_id: uid, officer, team: TEAMS[0], phone: '2557' + String(n).padStart(8, '0'), direction: 'OUT', call_date: day,
    call_time: '10:00:00', duration: 30, portfolio, match_type: portfolio ? 'CUSTOMER' : null, ref: portfolio ? 'R' + n : null, customer: null, synced_at: day + 'T10:00:00.000Z', outcome: 'CONNECTED', category: null });
  t.call_logs = [];
  days.forEach((d, i) => {
    for (let n = 0; n < 150; n++) t.call_logs.push(call('M' + i + '-' + n, 'U1', 'PILI G', d, n, n % 5 < 3));       // 90 customers' numbers and 60 others a day
    for (let n = 0; n < 1000; n++) t.call_logs.push(call('O' + i + '-' + n, 'U9', 'OTHER OFFICER', d, 1000 + n, true));
  });
  t.checklist_entries = days.flatMap(d => [{ day: d, name: 'PILI G', role: 'OFFICER', ticked_at: d + 'T08:00:00.000Z', late: false }, { day: d, name: 'OTHER OFFICER', role: 'OFFICER', ticked_at: d + 'T08:00:00.000Z', late: false }]);
  t.call_users.push({ user_id: 'U2', name: 'ASHA G', team: TEAMS[0], role: 'OFFICER', device_id: 'DEV2', active: true });
  _clearWidgetCache();
  /* AN OFFICER'S WEEKLY STARS ADD THREE READS TO THE FIRST TAP (handbook Part 369; the owner, 29 Dec 2026: "give officers weekly stars from customers reached", "we expect the current week to be live counting"):
     the call board's own week rows for this week and for last week (the database adds them up, one call each, no rows of the call log come back) and the list of registered phones (whose calls are an officer's). All
     three are ONE reading shared by every phone on this server, kept ten minutes for the running week and an hour for a finished one, so the next officer's tap asks for none of them (asserted below). */
  const row = (name, calls, dials) => ({ name, team: TEAMS[0], dials, calls, duration: 30 * calls, otherDuration: 0, portfolio: calls, nonPortfolio: 0, connected: calls, customers: calls, pfCalls: calls, pfDials: dials });
  const c = counting(t, { rpc: { call_board_rollup: () => ({ w: [row('PILI G', 450, 750), row('ASHA G', 90, 90)], t: [], min: 5, pf: true }) } });
  const out = await callApi(c.db, 'api_callMyPoints', ['DEV1'], NOW);
  assert.equal(out.parts.calls, 450, 'their own 90 customers\' numbers a day over five days, and nobody else\'s');
  assert.deepEqual(out.reach.now, { stars: 5, pct: 167, own: 450, avg: 270, n: 2 }, 'against the average of the officers who called this week');
  const cold = c.stat();
  await callApi(c.db, 'api_callMyPoints', ['DEV1'], NOW);
  const warm = { trips: c.stat().trips - cold.trips, rows: c.stat().rows - cold.rows };
  const before = c.stat();
  await callApi(c.db, 'api_callMyPoints', ['DEV2'], NOW);
  const next = { trips: c.stat().trips - before.trips, rows: c.stat().rows - before.rows };
  const line = `${cold.trips}/${cold.rows} cold, ${warm.trips}/${warm.rows} a second tap, ${next.trips}/${next.rows} the next officer (trips/rows)`;
  const advice = `\n  This one runs on a PHONE, on mobile data, and is the officer's own tap. Ask the database to do more before asking the handset to wait longer.\n  Measured: ${line}`;
  assert.ok(cold.trips <= 13 && cold.rows <= 525, `the first tap took ${cold.trips} trips and ${cold.rows} rows (ceilings 13 and 525).` + advice);
  assert.ok(next.trips <= 10, `the next officer's tap took ${next.trips} trips: the average and the phones are one reading for every phone (ceiling 10).` + advice);
  assert.ok(warm.trips <= 1 && warm.rows <= 2, `a second tap within a minute took ${warm.trips} trips and ${warm.rows} rows (ceilings 1 and 2: who is asking).` + advice);
  console.log('  [speed] the points under the stars: ' + line);
});

/* THE SAME TAP BY A PMO COLLECTION OFFICER (handbook Part 324; the owner, 26 Dec 2026: "The last column of teams and staff table is PMO COLLECTION!"). Their teams are on their access code, which the registry
   of teams (kept) lays over the Collection column, so the card finds them as it finds every other leader and makes the ONE read a leader's card makes that an officer's does not: the week's record of their
   OWN teams, three lines a team. This is the read the order adds to /api/call, so it has a ceiling of its own: one trip more than the officer's card above, and the rows of their own teams only (this book
   holds 40 teams' weeks: the row ceiling is what keeps the other 32 out).
   Measured on this book: 10 trips / 523 rows on the first tap (450 of them the officer's own calls, 24 the week of their eight teams), 1 / 1 on a second within a minute. A ceiling, not a target. */
test('speed: the points under the stars for a PMO Collection officer read one thing more than an officer\'s: the week\'s record of their own teams', async () => {
  const t = bigBook();
  t.call_users.push({ user_id: 'U1', name: 'PILI G', team: TEAMS[0], role: 'PMO COLLECTION', device_id: 'DEV1', active: true, is_leader: true });
  t.access_codes.push({ code: 'PC-SPEED', name: 'PILI G', role: 'PMO COLLECTION', teams: TEAMS.slice(0, 8), tabs: [] });
  const days = ['2026-07-20', '2026-07-21', '2026-07-22', '2026-07-23', '2026-07-24'];
  const call = (id, uid, officer, day, n, portfolio) => ({ id, user_id: uid, officer, team: TEAMS[0], phone: '2557' + String(n).padStart(8, '0'), direction: 'OUT', call_date: day,
    call_time: '10:00:00', duration: 30, portfolio, match_type: portfolio ? 'CUSTOMER' : null, ref: portfolio ? 'R' + n : null, customer: null, synced_at: day + 'T10:00:00.000Z', outcome: 'CONNECTED', category: null });
  t.call_logs = [];
  days.forEach((d, i) => {
    for (let n = 0; n < 150; n++) t.call_logs.push(call('M' + i + '-' + n, 'U1', 'PILI G', d, n, n % 5 < 3));
    for (let n = 0; n < 1000; n++) t.call_logs.push(call('O' + i + '-' + n, 'U9', 'OTHER OFFICER', d, 1000 + n, true));
  });
  t.checklist_entries = days.map(d => ({ day: d, name: 'PILI G', role: 'PMO COLLECTION', ticked_at: d + 'T08:00:00.000Z', late: false }));
  t.performance_records = TEAMS.flatMap(tm => ['sales', 'collection', 'recovery'].map(metric => ({ period: 'week', period_start: '2026-07-20', metric, scope: 'team', name: tm, value: 80, basis: 100, pct: null })));
  _clearWidgetCache();
  const c = counting(t);
  const out = await callApi(c.db, 'api_callMyPoints', ['DEV1'], NOW);
  assert.equal(out.leader, true, 'the teams on their code make them a leader of the points');
  assert.equal(out.parts.calls, 450); assert.equal(out.parts.performance, 80, 'collection of their eight teams, 80%: PMO Collection is paid by its own work, and no early sheet is read for it (handbook Part 354)');
  const cold = c.stat();
  await callApi(c.db, 'api_callMyPoints', ['DEV1'], NOW);
  const warm = { trips: c.stat().trips - cold.trips, rows: c.stat().rows - cold.rows };
  const line = `${cold.trips}/${cold.rows} cold, ${warm.trips}/${warm.rows} a second tap (trips/rows)`;
  const advice = `\n  This one runs on a PHONE, on mobile data, and is the officer's own tap. Ask the database to do more before asking the handset to wait longer.\n  Measured: ${line}`;
  assert.ok(cold.trips <= 11 && cold.rows <= 550, `the first tap took ${cold.trips} trips and ${cold.rows} rows (ceilings 11 and 550: the officer's card and the week of their own eight teams).` + advice);
  assert.ok(warm.trips <= 1 && warm.rows <= 2, `a second tap within a minute took ${warm.trips} trips and ${warm.rows} rows (ceilings 1 and 2: who is asking).` + advice);
  console.log('  [speed] the points under the stars, a PMO Collection officer: ' + line);
});

/* AN EARLY COLLECTION OFFICER'S CARD (handbook Part 354; the owner, 29 Dec 2026: PMO units collect points from their own work). Their performance points are the early-collection sheet of their own teams, so the card
   reads it: the sheets' totals through the database's function where it has it, and the corrections register. Only for a role whose weights count early collection; every other card is as above.
   The reads run together and are given three seconds (a card that cannot have them shows no performance figure, never a nought).
   Measured on this book, which has no totals function: 16 trips / 123 rows on the first tap (the sheet rows of their eight teams only, two rows a day each), against 10 for the PMO Collection officer above,
   who reads no early sheet; a second tap costs the who-is-asking read alone. A ceiling, not a target. */
test('speed: the points under the stars for an early collection officer read the early sheet of their own teams and nothing of the company\'s', async () => {
  const t = bigBook();
  t.call_users.push({ user_id: 'U1', name: 'ASHA E', team: TEAMS[0], role: 'EXPECTED OFFICER', device_id: 'DEV1', active: true, is_leader: true });
  t.teams = t.teams.map((x, i) => (i < 8 ? { ...x, expected: 'ASHA E' } : x));
  t.pmo_adjustments = [];
  const days = ['2026-07-20', '2026-07-21', '2026-07-22', '2026-07-23', '2026-07-24'];
  t.repayment_snapshots = t.repayment_snapshots || [];
  for (const d of days) for (const tm of TEAMS) for (let n = 0; n < 2; n++) t.repayment_snapshots.push({ snapshot_type: 'initial', snapshot_date: d, team: tm, ref: 'E' + tm + d + n, payment_expected: 1000, arrears: n ? 1000 : 0, todays_status: n ? 'UNPAID' : 'PAID', upload_batch: 'e1', created_at: d + 'T04:00:00Z' });
  t.performance_records = [];
  _clearWidgetCache();
  const c = counting(t);
  const out = await callApi(c.db, 'api_callMyPoints', ['DEV1'], NOW);
  assert.equal(out.leader, true);
  assert.equal(out.parts.performance, 50, 'half of the early sheet of their eight teams was paid');
  const cold = c.stat();
  await callApi(c.db, 'api_callMyPoints', ['DEV1'], NOW);
  const warm = { trips: c.stat().trips - cold.trips, rows: c.stat().rows - cold.rows };
  const line = `${cold.trips}/${cold.rows} cold, ${warm.trips}/${warm.rows} a second tap (trips/rows)`;
  assert.ok(cold.trips <= 17 && cold.rows <= 200, `the first tap took ${cold.trips} trips and ${cold.rows} rows (ceilings 17 and 200: the sheet rows of their own eight teams, never the other 32).\n  Measured: ${line}`);
  assert.ok(warm.trips <= 1 && warm.rows <= 2, `a second tap within a minute took ${warm.trips} trips and ${warm.rows} rows (ceilings 1 and 2).\n  Measured: ${line}`);
  console.log('  [speed] the points under the stars, an early collection officer: ' + line);
});

/* THE BELL WITH A PROMISE DUE TODAY (handbook Part 161). The owner's order (25 Nov): a promise due today, with no recovery and no "Amepigiwa leo", is
   told again every three hours. Whether anybody has acted on it is asked of the day's called numbers and the typed payments, ONCE for all of the reader's
   promises due today and only when there is one: a reader with none pays exactly what the two bells above are budgeted at. The day's called numbers are
   the set every list asks, kept thirty seconds and shared while in flight; the typed payments are the register the phone's reports ask, kept and budgeted.
   Measured on this book (one promise due today for the team): the bell 6 and the phone's bell 6 before, and the figures asserted below after. A ceiling. */
test('speed: the bell with a promise due today asks the day\'s calls and the typed payments once each, on both doors', async () => {
  const withPromise = () => {
    const t = bigBook();
    t.call_users.push({ user_id: 'U1', name: 'JUMA G', team: TEAMS[0], role: 'OFFICER', device_id: 'DEV1', active: true });
    t.teams = t.teams.map(x => (x.team === TEAMS[0] ? { ...x, team_code: 'TEAM01' } : x));
    t.pmo_adjustments = [];
    t.followup_status.push({ ref: 'PROM1', team: TEAMS[0], full_name: 'MTEJA', contact: '0714777001', guarantor_contact: '0755777001', arrears: 4000, status: 'Defaulter',
      fu_status: 'AMETOA AHADI', promise_date: '2026-07-24', promise_amt: 1000, comment_by: 'JUMA G' });
    return t;
  };
  const base = counting(bigBook()); await portalApi(base.db, OFFICER, 'notifications', {}, NOW);
  const portal = counting(withPromise()); await portalApi(portal.db, OFFICER, 'notifications', {}, NOW);
  assert.ok(portal.stat().trips - base.stat().trips <= 4, `the portal's bell took ${portal.stat().trips} trips with a promise due today against ${base.stat().trips} without (at most 4 more: the settings the check reads, the day's calls, the typed payments)`);
  assert.ok(portal.stat().rows <= 200, `the portal's bell read ${portal.stat().rows} rows`);
  const t = withPromise(); const ph = counting(t);
  await callApi(ph.db, 'api_callNotifications', ['DEV1'], NOW);
  const baseP = counting((() => { const b = bigBook(); b.call_users.push({ user_id: 'U1', name: 'JUMA G', team: TEAMS[0], role: 'OFFICER', device_id: 'DEV1', active: true }); b.teams = b.teams.map(x => (x.team === TEAMS[0] ? { ...x, team_code: 'TEAM01' } : x)); return b; })());
  await callApi(baseP.db, 'api_callNotifications', ['DEV1'], NOW);
  assert.ok(ph.stat().trips - baseP.stat().trips <= 4, `the phone's bell took ${ph.stat().trips} trips with a promise due today against ${baseP.stat().trips} without (at most 4 more)`);
  assert.ok(ph.stat().trips <= 10 && ph.stat().rows <= 200, `the phone's bell with a promise due today: ${ph.stat().trips} trips, ${ph.stat().rows} rows (a ceiling of 10 and 200)`);
});

test('speed: the bell reads a page, not a table', async () => {
  /* The specific mistake this guards. The bell shows sixty items; it used to read every
     complaint and every comment ever written -- measured at 204,000 rows and 40 MB against a
     real book -- to find them. The budget above catches the round trips; this catches the
     rows, because a single query that drags a whole table is one round trip and still wrong. */
  const c = counting(bigBook());
  await portalApi(c.db, OFFICER, 'notifications', {}, NOW);
  const { rows } = c.stat();
  assert.ok(rows <= 200, `the bell read ${rows.toLocaleString()} rows to show at most 60 items`);
});

/* =====================================================================================
   THE ONE THAT TURNED THE DATABASE RED.

     "Whenever we insist our field officers to use the app, postgres gets full red, i can't
      even upload report updates, we get delay errors and so on."

   The budget above bounds ONE sync. It could not see the real fault, which was that the
   phone index was rebuilt from scratch on EVERY sync -- the whole company book, per handset,
   every five minutes, all day. One request looked reasonable; three hundred of them were a
   full-book scan roughly once a second, and the uploads queued behind them.

   So this measures what the budget could not: the SECOND handset, and the three hundredth.
   ===================================================================================== */
test('speed: the phone index is built once and shared, not rebuilt per handset', async () => {
  const t = bigBook();
  for (let i = 1; i <= 12; i++) {
    t.call_users.push({ user_id: 'U' + i, name: 'OFF' + i, team: TEAMS[i % TEAMS.length],
      role: 'OFFICER', device_id: 'DEV' + i, active: true });
  }
  t.settings.push({ key: 'DATA_VERSION', value: '1000' });
  const c = counting(t);
  const sync = i => callApi(c.db, 'api_callSync',
    ['DEV' + i, [{ num: '0712000001', ts: Date.parse('2026-07-24T07:00:00Z') + i, dur: 60, outcome: 'CONNECTED' }]], NOW);

  await sync(1);
  const first = c.stat().rows;
  assert.ok(first > 1000, 'the first handset does build the index -- ' + first + ' rows');

  let before = c.stat().rows;
  for (let i = 2; i <= 12; i++) {
    await sync(i);
    const after = c.stat().rows;
    assert.ok(after - before < 100,
      `handset ${i} re-read ${after - before} rows to sync one call -- the index is not being shared. `
      + 'This is the exact regression that made the database unusable with the officers on it.');
    before = after;
  }

  /* AND IT MUST NOT GO STALE PAST AN UPLOAD. DATA_VERSION is stamped by api/upload.js, so a
     newly uploaded customer has to be matchable on the very next sync -- a cache that outlived
     an upload would quietly mark real portfolio calls as somebody else's. */
  c.db._dump('settings').find(r => r.key === 'DATA_VERSION').value = '2000';
  before = c.stat().rows;
  await sync(1);
  assert.ok(c.stat().rows - before > 1000,
    'an upload must force the index to rebuild on the next sync');
});

test('speed: opening the app is one wait, not ten', async () => {
  /* Three hundred handsets open this on the same Monday morning. Every round trip here is a
     connection held while they all do it, and they used to be taken strictly one after
     another -- the teams list, the device, five separate single-row settings reads, the
     teams table a second time for the rotation check. */
  const t = bigBook();
  t.call_users.push({ user_id: 'U1', name: 'JUMA G', team: TEAMS[0], role: 'OFFICER',
    device_id: 'DEV1', active: true });
  const c = counting(t);
  await callApi(c.db, 'api_callBoot', ['DEV1'], NOW);
  const { trips } = c.stat();
  assert.ok(trips <= 6, `boot took ${trips} round trips (budget 6). `
    + 'Settings belong in one `in` query and the teams table should be read once.');
});

/* THE LINK RULE (handbook Part 182; the owner, 30 Nov 2026: "I want to choose roles that cant access the sytem nor app through link - so detect that at login" ...
   "so even already logged in roles, if i add them at app only they'll get kicked out from web access").
   A role the admin ticks in Settings works HOPE Calls in the installed app only. Rule 1, counted and written down beside linkGateHandset_ in call-core.js:
     - THE INSTALLED APP PAYS NOTHING, on any list, any ping or the boot, with a role ticked or none: the request's own word (`via: 'app'`) is a string test, and the
       rule's settings row is never read for it. The same trips and the same rows as the handlers cost before the rule existed (a call with no request context).
     - A BROWSER pays ONE small read of ONE settings row, kept half a minute for each server process and shared by every browser request; its boot pays no read at all
       (the row rides the boot's one settings query, which answers one row more when a role is ticked).
   So nothing an officer in the field does got slower; what was added is paid by the browsers the rule exists to turn away. */
test('speed: the link rule costs the installed app nothing on a list, a ping or the boot; a browser pays one small settings read, once in half a minute', async () => {
  const APP = { via: 'app' }, WEB = { via: 'web' }, KEY = 'APP_ONLY_ROLES';
  const mk = picked => {
    const t = bigBook();
    t.call_users.push({ user_id: 'U1', name: 'JUMA G', team: TEAMS[0], role: 'OFFICER', device_id: 'DEV1', active: true });
    if (picked) t.settings.push({ key: KEY, value: JSON.stringify(picked) });
    return counting(t);
  };
  const REQS = [['api_callList', ['DEV1', 'today']], ['api_callList', ['DEV1', 'defaulters']], ['api_callList', ['DEV1', 'expdf']], ['api_callSync', ['DEV1', []]]];
  for (const [fn, args] of REQS) {
    const what = fn + ' ' + JSON.stringify(args.slice(1));
    const cost = async (picked, ctx) => { const c = mk(picked); await callApi(c.db, fn, args, NOW, ctx); return c.stat(); };
    const plain = await cost(null, null);                                    // no request context: the handler exactly as it was before the rule
    for (const picked of [null, ['GMO'], ['FIELD OFFICER'], ['FIELD OFFICER', 'GMO', 'PMO COLLECTION']]) {
      assert.deepEqual(await cost(picked, APP), plain, `${what}, the installed app, ticked ${JSON.stringify(picked)}: the same trips and rows as before the rule`);
    }
    // a browser, nothing ticked: one trip more (the rule's row, which is not there: no row)
    const web0 = await cost(null, WEB);
    assert.deepEqual(web0, { trips: plain.trips + 1, rows: plain.rows }, `${what}, a browser, nothing ticked: one small read`);
    // a browser, another role ticked: the same one trip (the row is read by its key as ONE row, which this counter, built for lists, does not add to the rows)
    const web1 = await cost(['GMO'], WEB);
    assert.deepEqual(web1, { trips: plain.trips + 1, rows: plain.rows }, `${what}, a browser, another role ticked: one small read of one row by its key`);
    // and it is ONE read for the half minute, whatever the browser asks next
    const c = mk(['GMO']);
    await callApi(c.db, fn, args, NOW, WEB); const first = c.stat();
    await callApi(c.db, 'api_callSync', ['DEV1', []], NOW + 5000, WEB); const ping = c.stat();
    const c2 = mk(['GMO']); await callApi(c2.db, fn, args, NOW, null); await callApi(c2.db, 'api_callSync', ['DEV1', []], NOW + 5000, null);
    assert.equal(ping.trips - first.trips, c2.stat().trips - (first.trips - 1), `${what}: the ping five seconds later reads the rule's row no more`);
    // a browser of a ticked role is refused BEFORE the list's own reads: it costs less than the list, never more
    const c3 = mk(['FIELD OFFICER']);
    await assert.rejects(() => callApi(c3.db, fn, args, NOW, WEB), e => e && e.appOnly === true && e.status === 403);
    assert.ok(c3.stat().trips <= 2, `${what}: a browser that is put out costs the device lookup and the rule's row (${c3.stat().trips} trips)`);
  }
  // the boot: no trip more for anybody; one row more only where a role is ticked (the settings query answers it)
  const boot = async (picked, ctx) => { const c = mk(picked); const r = await callApi(c.db, 'api_callBoot', ['DEV1'], NOW, ctx); return { ...c.stat(), ok: r.ok, error: r.error }; };
  const b0 = await boot(null, null);
  assert.equal(b0.ok, true);
  for (const ctx of [APP, WEB]) {
    assert.deepEqual(await boot(null, ctx), b0, 'the boot, nothing ticked: ' + JSON.stringify(ctx));
    assert.deepEqual(await boot(['GMO'], ctx), { ...b0, rows: b0.rows + 1 }, 'the boot, another role ticked: the same trips, the one row of the rule: ' + JSON.stringify(ctx));
  }
  assert.deepEqual(await boot(['FIELD OFFICER'], APP), { ...b0, rows: b0.rows + 1 }, 'the boot of the installed app, its own role ticked: let in, the same trips');
  const out = await boot(['FIELD OFFICER'], WEB);
  assert.equal(out.error, 'APP_ONLY'); assert.ok(out.trips <= b0.trips, 'a browser turned away at the boot costs no trip more than one let in');
});

test('speed: "amepigiwa leo" is read once per half-minute, not once per list', async () => {
  /* The second whole-table read on a hot path, and the one that gets WORSE as the day goes on:
     three hundred officers making fifty calls each is fifteen thousand rows of call_logs, and
     every list load from every handset dragged all of them. A system that is fine when it is
     tested and fails when it is busy. */
  const t = bigBook();
  for (let i = 1; i <= 6; i++) {
    t.call_users.push({ user_id: 'U' + i, name: 'OFF' + i, team: TEAMS[i], role: 'OFFICER',
      device_id: 'DEV' + i, active: true });
  }
  // An afternoon's worth of calls.
  for (let i = 0; i < 3000; i++) {
    t.call_logs.push({ id: 'L' + i, user_id: 'U1', phone: '07120' + String(i).padStart(5, '0'),
      duration: 60, call_date: '2026-07-24', portfolio: true });
  }
  const c = counting(t);
  await callApi(c.db, 'api_callList', ['DEV1', 'today'], NOW);
  const first = c.stat().rows;
  assert.ok(first > 2000, 'the first list does read the log -- ' + first + ' rows');

  let before = c.stat().rows;
  for (let i = 2; i <= 6; i++) {
    await callApi(c.db, 'api_callList', ['DEV' + i, 'today'], NOW);
    const after = c.stat().rows;
    assert.ok(after - before < 2000,
      `handset ${i} re-read ${after - before} rows -- the called-today set is not being shared, `
      + 'and this read grows all day as the officers work.');
    before = after;
  }
});

/* =====================================================================================
   THE PANEL THAT STOPPED THE UPLOADS IT WAS THERE TO HELP WITH.

     "i can't even upload report appdates we get delay errors and so on"

   The upload page's "what is already in?" panel read FOUR WHOLE TABLES with no date filter --
   every expected row, every defaulter row, every payment and every call ever recorded -- to
   answer a question about ONE DAY, on the page whose entire job is to accept an upload.

   Not one of those rows was ever shown: every figure on it is a count or a maximum. Both
   budgets below are deliberately far below the size of the book they run against, so a return
   to reading rows fails here instead of in the field on a Monday morning.
   ===================================================================================== */
const UPLOADER = { code: 'U', name: 'UPLOADER', role: 'ADMIN', teams: null, tabs: ['settings', 'upload'] };

function yearOfHistory() {
  const t = bigBook();
  const day = i => new Date(Date.parse('2026-07-24') - i * 86400000).toISOString().slice(0, 10);
  for (let d = 7; d < 120; d++) {
    for (let i = 0; i < 500; i++) {
      t.repayment_snapshots.push({ ref: 'H' + i, team: TEAMS[i % 40], payment_expected: 1000,
        todays_status: 'PAID', arrears: 0, snapshot_type: 'today', snapshot_date: day(d),
        upload_batch: 'h' + d, created_at: day(d) + 'T04:00:00Z' });
    }
  }
  for (let i = 0; i < 30000; i++) {
    t.call_logs.push({ id: 'CL' + i, user_id: 'U' + (i % 300), phone: '0712',
      duration: 60, call_date: day(i % 120) });
  }
  return t;
}

test('speed: the upload panel asks the database to count, instead of reading the book', async () => {
  const t = yearOfHistory();
  const total = t.repayment_snapshots.length + t.defaulter_snapshots.length + t.call_logs.length;
  const c = counting(t, { rpc: UPLOAD_STATUS_RPC });
  const d = await portalApi(c.db, UPLOADER, 'uploadStatus', {}, NOW);
  const { trips, rows } = c.stat();
  assert.equal(d.lifetime, true, 'with the migration it reports real lifetime totals');
  assert.ok(trips <= 3, `uploadStatus took ${trips} round trips (budget 3) -- it is a count, not a read`);
  assert.ok(rows <= 60,
    `uploadStatus read ${rows.toLocaleString()} rows out of a book of ${total.toLocaleString()}. `
    + 'Every figure on that panel is a count or a maximum; none of them needs a customer row.');
});

test('speed: without the migration the upload panel still reads ONE DAY, never the book', async () => {
  /* Migrations here are run by hand, so between a deploy and that being done this page still
     has to work -- but it must never go back to reading everything. It answers from the chosen
     day and reports the lifetime totals as unknown, which is the honest trade. */
  const t = yearOfHistory();
  const total = t.repayment_snapshots.length + t.defaulter_snapshots.length + t.call_logs.length;
  const c = counting(t);                       // no rpc -- the un-migrated world
  const d = await portalApi(c.db, UPLOADER, 'uploadStatus', {}, NOW);
  const { rows } = c.stat();
  assert.equal(d.lifetime, false);
  assert.ok(d.note && /2026-08-10-upload-status/.test(d.note), 'and says which file to run');
  assert.ok(rows < total / 10,
    `the fallback read ${rows.toLocaleString()} of ${total.toLocaleString()} rows -- it must read `
    + 'the chosen day only, not the whole book.');
});

test('speed: calls-per-officer is counted by the database, not by reading every call', async () => {
  const t = yearOfHistory();
  t.call_users.push({ user_id: 'U1', name: 'JUMA G', team: TEAMS[0], role: 'OFFICER', device_id: 'DEV1', active: true });
  const c = counting(t, { rpc: UPLOAD_STATUS_RPC });
  await portalApi(c.db, UPLOADER, 'callUsers', {}, NOW);
  const { rows } = c.stat();
  assert.ok(rows <= 400,
    `callUsers read ${rows.toLocaleString()} rows. call_logs grows forever -- 300 officers at `
    + 'fifty calls a day is five and a half million a year, and counting them here read all of it.');
});

test('speed: an officer does not download forty teams of abnormal payments to read one', async () => {
  /* listTable feeds Abnormal Payments, Restructures and Demand Notices. It read the WHOLE
     table and discarded what the viewer may not see -- on tables that only ever grow. */
  const t = bigBook();
  for (let i = 0; i < 4000; i++) {
    t.abnormal_payments.push({ id: 'A' + i, team: TEAMS[i % 40], paid: 1234,
      ref_no: 'R' + i, customer_name: 'C' + i, created_at: '2026-07-20T08:00:00Z' });
  }
  const c = counting(t);
  // The whole window: the tab itself opens on one day (abnormalDay_), and the cost question
  // here is the table's scoping, not the day.
  const d = await portalApi(c.db, OFFICER, 'abnormal', { date: 'all' }, NOW);
  const { rows } = c.stat();
  assert.equal(d.count, 100, 'one team of the forty -- the same answer as before');
  assert.ok(rows <= 400,
    `an officer read ${rows.toLocaleString()} rows to see ${d.count}. Team scoping belongs in `
    + 'the query, not in a filter after the whole table has crossed the wire.');
});

test('scoping abnormal payments at the database keeps EXACTLY the rows it kept before', async () => {
  /* The optimisation must not change the answer. A row with NO team is the case that could
     have gone wrong: teamAllowed() rejects it for a scoped user, so an `in` filter that drops
     it agrees -- but an ALL-teams admin must still see it. */
  const t = bigBook();
  t.abnormal_payments.push({ id: 'N1', team: null, paid: 500, ref_no: 'NOTEAM', created_at: '2026-07-20T08:00:00Z' });
  t.abnormal_payments.push({ id: 'T1', team: TEAMS[0], paid: 700, ref_no: 'MINE', created_at: '2026-07-20T08:00:00Z' });
  const asOfficer = await portalApi(fakeDb(t), OFFICER, 'abnormal', { date: 'all' }, NOW);
  assert.deepEqual(asOfficer.rows.map(r => r.ref_no), ['MINE'], 'a team-less row is not theirs');
  const asAdmin = await portalApi(fakeDb(t), ADMIN, 'abnormal', { date: 'all' }, NOW);
  assert.equal(asAdmin.rows.length, 2, 'but the admin still sees it -- nothing is lost from the table');
});

/* THE SAME PROOF FOR IMPREST -- narrowing the query must not narrow the ANSWER, only the cost
   of getting it. `imprestQueueOldWay` is the pre-fix algorithm, character for character: fetch
   the whole table through the same fetchAll this file's real code uses, then filter and sort it
   in JavaScript. Run against the SAME fakeDb as the real (fixed) call, it sees rows in the
   identical fetch order fetchAll always produces (ordered by `id`, the page tiebreaker) -- so a
   row-for-row, order-for-order comparison against imprestQueue is a fair one, not an artefact
   of two different orderings agreeing by chance. */
async function imprestQueueOldWay(db, want) {
  const rows = await fetchAll(() => db.from('imprest_requests')
    .select('id, status, retired_at, retire_total, requested_at'));
  const all = rows.map(r => ({ id: String(r.id), status: r.status || 'pending',
    retiredAt: (r.retired_at && r.retire_total != null) ? Date.parse(r.retired_at) : null,
    at: r.requested_at ? Date.parse(r.requested_at) : null }));
  const shown = want === 'pending' ? all.filter(r => r.status === 'pending')
    : want === 'decided' ? all.filter(r => r.status !== 'pending')
    : want === 'toRetire' ? all.filter(r => r.status === 'approved' && !r.retiredAt) : all;
  return { ids: shown.sort((x, y) => (x.status === 'pending' ? 0 : 1) - (y.status === 'pending' ? 0 : 1)
      || (y.at || 0) - (x.at || 0)).map(r => r.id),
    counts: {
      pending: all.filter(r => r.status === 'pending').length,
      approved: all.filter(r => r.status === 'approved').length,
      rejected: all.filter(r => r.status === 'rejected').length,
      toRetire: all.filter(r => r.status === 'approved' && !r.retiredAt).length,
    } };
}
test('imprest queue: the HEAD-counted, filtered read returns EXACTLY the rows and counts the unfiltered-then-JS-filtered approach did', async () => {
  const db = fakeDb(bigBook());
  for (const want of ['pending', 'decided', 'toRetire', '', 'not-a-real-state']) {
    const old = await imprestQueueOldWay(db, want);
    const q = await portalApi(db, OFFICER, 'imprestQueue', want ? { state: want } : {}, NOW);
    assert.deepEqual(q.rows.map(r => r.id), old.ids,
      `imprestQueue state=${JSON.stringify(want)} must return the same rows, in the same order`);
    /* `waiting` (requests with the OPM, not yet the GM's) is the one count added since; a book nobody routed has none. */
    assert.deepEqual(q.counts, { ...old.counts, waiting: 0 },
      `imprestQueue state=${JSON.stringify(want)} must report the same KPI counts as before`);
  }
});

/* Same idea for the report: `reportExpected` reads imprestReport's OWN published logic (the
   date filter, the status filter, the totals) straight off the raw fixture rows -- what the
   whole-book Promise.all used to hand it before any narrowing existed. Rows are compared as a
   SET (sorted ids), not an exact sequence: both the old and the new code sort a report only by
   `at`, and many requests in this fixture share a travel date and therefore a requested_at --
   so which of two same-instant rows prints first was never a promise either version made. The
   totals, which are sums and counts, are compared exactly. */
function isDayLike_(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
function reportExpected(t, args) {
  const a = args || {};
  const from = isDayLike_(a.from) ? a.from : null;
  const to = isDayLike_(a.to) ? a.to : null;
  const want = String(a.status || '').trim();
  const inPeriod = t.imprest_requests
    .filter(r => !from || r.travel_date >= from)
    .filter(r => !to || r.travel_date <= to)
    .map(r => ({ id: String(r.id), status: r.status,
      retiredAt: !!(r.retired_at && r.retire_total != null),
      approved: r.approved_amount == null ? null : Number(r.approved_amount),
      fundedAmount: r.funded_amount == null ? null : Number(r.funded_amount),
      retireTotal: r.retire_total == null ? null : Number(r.retire_total),
      retireBalance: r.retire_balance == null ? null : Number(r.retire_balance) }));
  const shown = inPeriod.filter(r => {
    if (want === 'retired') return !!r.retiredAt;
    if (want === 'toRetire') return r.status === 'approved' && !r.retiredAt;
    if (want === 'toFund') return r.status === 'approved' && r.fundedAmount == null;
    return !['pending', 'approved', 'rejected'].includes(want) || r.status === want;
  });
  const approvedRows = inPeriod.filter(r => r.status === 'approved');
  return { ids: shown.map(r => r.id).sort(),
    totals: {
      count: inPeriod.length,
      pending: inPeriod.filter(r => r.status === 'pending').length,
      rejected: inPeriod.filter(r => r.status === 'rejected').length,
      approved: approvedRows.length,
      approvedAmount: approvedRows.reduce((s, r) => s + (r.approved || 0), 0),
      funded: approvedRows.filter(r => r.fundedAmount != null).length,
      fundedAmount: approvedRows.reduce((s, r) => s + (r.fundedAmount || 0), 0),
      toFund: approvedRows.filter(r => r.fundedAmount == null).length,
      retired: approvedRows.filter(r => r.retiredAt).length,
      toRetire: approvedRows.filter(r => !r.retiredAt).length,
      spent: approvedRows.reduce((s, r) => s + (r.retiredAt ? (r.retireTotal || 0) : 0), 0),
      toRefund: approvedRows.reduce((s, r) => s + (r.retireBalance != null && r.retireBalance > 0 ? r.retireBalance : 0), 0),
      toReimburse: approvedRows.reduce((s, r) => s + (r.retireBalance != null && r.retireBalance < 0 ? -r.retireBalance : 0), 0),
    } };
}
test('imprest report: narrowing travel_date at the database keeps EXACTLY the rows and totals it kept before', async () => {
  const t = bigBook();
  const cases = [
    {},                                                     // the genuine whole-book request
    { from: '2026-07-24', to: '2026-07-24' },                // one real day -- the sliver
    { from: '2026-06-01', to: '2026-06-30' },                 // a month, with retirements in it
    { from: '2026-06-01', to: '2026-06-30', status: 'approved' },
    { from: '2026-06-01', to: '2026-06-30', status: 'toRetire' },
    { to: '2026-01-01' },                                     // open-ended on one side
  ];
  for (const args of cases) {
    const expected = reportExpected(t, args);
    const rep = await portalApi(fakeDb(t), OFFICER, 'imprestReport', args, NOW);
    assert.deepEqual(rep.rows.map(r => r.id).sort(), expected.ids,
      `imprestReport ${JSON.stringify(args)} must return the same set of rows as before`);
    assert.deepEqual(rep.totals, { ...expected.totals, waiting: 0 },
      `imprestReport ${JSON.stringify(args)} must report the same totals as before`);
  }
});

/* =====================================================================================
   THE WHOLE-SYSTEM GUARD, AND THE REASON IT EXISTS.

     "i expect to - fungua mfumo, did that ... and its my most fear"

   Opening the system means every officer in the company can reach every screen they are
   entitled to, at the same time, on a Monday morning. The individual budgets above bound the
   screens somebody thought to measure. This bounds ALL OF THEM, and it bounds the one thing
   that actually decides whether opening the door is safe:

       HOW MUCH DOES ONE ORDINARY OFFICER READ?

   An officer holds ONE team of forty. Every screen they open should therefore read roughly a
   fortieth of the book. Where it reads the whole book instead, the cause is always the same
   mistake -- fetch everything, filter in JavaScript -- and it is invisible in testing because
   a fortieth and a whole are the same number when there is only one team in the fixture.

   That mistake was found on FIVE endpoints at once by measuring exactly this, and the tell was
   unmistakable: the officer read the identical number of rows as the admin.

   THIS TEST SWEEPS EVERY READ-ONLY PORTAL FUNCTION. A new screen is covered the day it is
   added, without anybody remembering to add it here. If it trips, the fix is virtually never
   to raise the ceiling -- it is to put the team filter in the query.
   ===================================================================================== */
/* tabs: [] was NOT a no-op, and this comment used to claim it was. FN_TAB gates many screens
   besides imprest -- dashboard, expected, followup, weekly, complaints, restructure, abnormal,
   credit, teams and more all name a tab ONE_TEAM has never held -- and every one of them hits
   tabGate_'s Forbidden before a single query runs. The catch below reads that refusal exactly
   like "not permitted, not applicable" and skips it, so THIS SWEEP HAS NEVER COVERED EVERY
   READ-ONLY PORTAL FUNCTION the way its own header above claims; it covers only the ones a
   blank-tabs officer can reach. That gap predates this change and is not fixed by it.

   What this change DOES fix: imprestMine/imprestQueue/imprestReport/imprestRoles were among
   the silently-skipped functions, and are the one whole-book book this file otherwise has no
   test for at all. Ticking impreq/impappr/imprep -- the same three tabs OFFICER already
   carries through USER_TABS above, and used by no other FN_TAB entry -- brings exactly those
   four into both sweeps below without touching what any other function is gated on. Closing
   the rest of the gap means giving ONE_TEAM a fuller, still-single-team tab set and is a
   separate piece of work, not attempted here. */
const ONE_TEAM = { code: 'O', name: 'REC TEAM01', role: 'GMO', teams: [TEAMS[0]], tabs: ['impreq', 'impappr', 'imprep'] };
const OFFICER_ROW_CEILING = 4000;

/* Functions that CHANGE something. A speed sweep must not fire them, and their cost is not a
   read cost anyway. Everything not named here is swept. */
const WRITERS = new Set(['addComment', 'addComplaint', 'saveComplaint', 'resolveComplaint',
  'deleteComplaint', 'addRestructure', 'decideRestructure', 'addDemandNotice', 'addDeduction', 'hrDeduction', 'dedRateSet', 'dedRateDelete',
  'advStaffSave', 'advStaffStatus', 'advRequest', 'advDecide', 'saveTeam',
  'deleteTeam', 'saveRole', 'deleteRole', 'saveCallAgent', 'settingSet', 'settingDelete',
  'systemOpenSet', 'saveAccessCode', 'deleteAccessCode', 'commissionSave', 'saveStaffTeams',
  'purgeSnapshots', 'cleanFollowup', 'removeCallUser', 'changeMyCode', 'fuStatusesSave',
  'stampWeek', 'teamsImport', 'purgeSuperseded', 'retireUploads', 'saveHint', 'deleteHint',
  'rotateAccessCode', 'saveSettings', 'announcementSave', 'demandMessage', 'leadersSync', 'leadersSyncUndo', 'promoAdminOpen', 'promoAdminClose', 'promoRate', 'bundleRequest', 'bundleServe', 'bundleReject', 'bundleReopen']);

test('speed: NO screen lets one officer read the whole company book', async () => {
  const { PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
  const worst = [];
  for (const fn of PORTAL_FUNCTIONS) {
    if (WRITERS.has(fn)) continue;
    const c = counting(bigBook(), { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC } });
    try { await portalApi(c.db, ONE_TEAM, fn, {}, NOW); }
    catch (e) { continue; }                    // not permitted, or needs arguments -- not a read
    worst.push({ fn, rows: c.stat().rows });
  }
  worst.sort((a, b) => b.rows - a.rows);
  const over = worst.filter(w => w.rows > OFFICER_ROW_CEILING);
  assert.deepEqual(over, [],
    'These screens read more than ' + OFFICER_ROW_CEILING.toLocaleString() + ' rows for an officer '
    + 'who holds ONE team of forty:\n  '
    + over.map(w => w.fn + ' -- ' + w.rows.toLocaleString() + ' rows').join('\n  ')
    + '\n\n  Almost certainly a read that fetches every team and filters in JavaScript.'
    + '\n  The fix is `onTeams(q, user.teams)` in the QUERY, not a bigger number here.');
});

test('speed: an officer and an admin must NOT read the same amount', async () => {
  /* The tell. When a one-team officer reads exactly what an all-teams admin reads, the team
     filter is not in the query -- and that is true however small the test fixture is, which is
     what makes it a better check than any absolute number. Only screens with a meaningfully
     team-shaped book are compared; a settings list is the same for everybody by design. */
  const { PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
  const ALL_TEAMS = { code: 'A', name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'upload'] };
  const same = [];
  for (const fn of PORTAL_FUNCTIONS) {
    if (WRITERS.has(fn)) continue;
    const run = async user => {
      const c = counting(bigBook(), { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC } });
      try { await portalApi(c.db, user, fn, {}, NOW); } catch (e) { return null; }
      return c.stat().rows;
    };
    const [o, a] = [await run(ONE_TEAM), await run(ALL_TEAMS)];
    if (o == null || a == null) continue;
    if (a >= 2000 && o === a) same.push(fn);    // only where there is a real book to narrow
  }
  assert.deepEqual(same, [],
    'These screens read exactly as much for a ONE-TEAM officer as for an ALL-TEAMS admin, '
    + 'which means the team filter is not in the query:\n  ' + same.join('\n  '));
});

/* =====================================================================================
   A WEEK OF DECKS, EACH UPLOADED ON ITS OWN DAY -- INITIAL NOW READS THE SAME AS CURRENT.
   =====================================================================================
   Resolving the deck date per team AND per weekday used to be what made every defaulter
   visible without waiting on a re-upload, for 'initial' baselines specifically -- 'current' had
   already dropped it ("one file, all weekdays together, every time"). RUN-ME-032 v8 made
   'initial' read the identical way: "recovery is initial and current only from latest uploads
   - everywhere". Six weekdays, each uploaded on its own day, across forty teams -- only the
   single latest date's rows (Monday's) come back now, same fixture shape as the CURRENT test
   just below this one, and far cheaper: no per-team-per-weekday round trip at all. */
test('speed: INITIAL defaulters read the single latest date only, and cheaply', async () => {
  const WDS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const DATES = ['2026-07-24', '2026-07-23', '2026-07-22', '2026-07-21', '2026-07-20', '2026-07-17'];
  const rows = [];
  let n = 0;
  for (let w = 0; w < WDS.length; w++) {
    for (const team of TEAMS) {
      for (let i = 0; i < 40; i++) {
        rows.push({ id: 'd' + (++n), ref: 'R' + n, full_name: 'C' + n, team,
          status: 'Defaulter', arrears: 1000, ds: '2-4',
          snapshot_type: 'initial', snapshot_date: DATES[w], weekday: WDS[w],
          upload_batch: 'b' + w, created_at: DATES[w] + 'T06:00:00Z' });
      }
    }
  }
  const c = counting({ ...bigBook(), defaulter_snapshots: rows },
    { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC } });
  const out = await portalApi(c.db, ADMIN, 'defaulters', { type: 'initial' }, NOW);
  const s = c.stat();

  const mondayRows = TEAMS.length * 40;
  assert.equal(out.rows.length, mondayRows,
    `only today's whole-company upload counts: ${out.rows.length} of ${mondayRows}`);
  assert.equal(new Set(out.rows.map(r => r.weekday)).size, 1, 'today\'s one weekday, not all six');
  assert.ok(s.trips <= 6, `${s.trips} trips -- no per-team-per-weekday lookback needed any more`);
});

/* =====================================================================================
   CURRENT DEFAULTERS: THE SAME SPREAD-ACROSS-THE-WEEK SHAPE READS AS ONE DATE, CHEAPLY.
   =====================================================================================
   The mirror image of the test above, same fixture shape, 'current' instead of 'initial'.
   Only the single latest date's rows (Monday's, here) come back -- the older five weekdays'
   rows are leftovers from before "one whole-company file, every time" and must not resurrect
   a paid-off customer's team. This also costs far less: no deckDatesPerTeam round trip at all,
   just the one date lookup and the one page of rows on it. */
test('speed: CURRENT defaulters read the single latest date only, and cheaply', async () => {
  const WDS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const DATES = ['2026-07-24', '2026-07-23', '2026-07-22', '2026-07-21', '2026-07-20', '2026-07-17'];
  const rows = [];
  let n = 0;
  for (let w = 0; w < WDS.length; w++) {
    for (const team of TEAMS) {
      for (let i = 0; i < 40; i++) {
        rows.push({ id: 'd' + (++n), ref: 'R' + n, full_name: 'C' + n, team,
          status: 'Defaulter', arrears: 1000, ds: '2-4',
          snapshot_type: 'current', snapshot_date: DATES[w], weekday: WDS[w],
          upload_batch: 'b' + w, created_at: DATES[w] + 'T06:00:00Z' });
      }
    }
  }
  const c = counting({ ...bigBook(), defaulter_snapshots: rows },
    { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC } });
  const out = await portalApi(c.db, ADMIN, 'defaulters', {}, NOW);
  const s = c.stat();

  const mondayRows = TEAMS.length * 40;
  assert.equal(out.rows.length, mondayRows,
    `only today's whole-company upload counts: ${out.rows.length} of ${mondayRows}`);
  assert.equal(new Set(out.rows.map(r => r.weekday)).size, 1, 'today\'s one weekday, not all six');
  assert.ok(s.trips <= 6, `${s.trips} trips -- no per-team-per-weekday lookback needed any more`);
});

/* =====================================================================================
   THE ROLE MAP IS ONE READ FOR THE WHOLE COMPANY, NOT ONE PER SCREEN.
   =====================================================================================
   Widening a credit analyst to the teams they hold meant looking their name up in the teams
   table's role columns -- on EVERY list load, from every handset. Two hundred phones opening
   Leo, Kesho and Def through a morning is thousands of reads of a table whose answer is
   identical for all of them and changes when somebody is reassigned, which is not often and
   never in the middle of a Monday.

   Worse, callRoleKind then read the very same columns AGAIN on the same request to decide the
   narrowing -- two reads of one small table to answer two halves of one question.
   ===================================================================================== */
test('speed: the second handset does not re-read the teams role columns', async () => {
  const t = bigBook();
  t.teams = t.teams.map((x, i) => ({ ...x, credit: i === 0 ? 'ANALYST A' : null }));
  t.call_users = [
    { user_id: 'u1', device_id: 'DEV1', name: 'ANALYST A', team: TEAMS[0], role: 'OFFICER', is_leader: false },
    { user_id: 'u2', device_id: 'DEV2', name: 'ANALYST A', team: TEAMS[0], role: 'OFFICER', is_leader: false },
  ];
  const c = counting(t, { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC } });

  await callApi(c.db, 'api_callList', ['DEV1', 'defaulters'], NOW);
  const first = c.stat().trips;
  await callApi(c.db, 'api_callList', ['DEV2', 'defaulters'], NOW);
  const second = c.stat().trips - first;

  /* The SECOND handset is the one that shows it. The first pays for the map; every other
     handset in the same minute rides on it, and the scope widening plus the role narrowing
     between them cost nothing extra at all. */
  assert.ok(second <= first, `the second handset cost more than the first: ${second} vs ${first}`);
  assert.ok(second <= 6, `${second} trips for a warm handset -- the role map is being re-read`);
});

/* =====================================================================================
   A BEAT READ `settings` FOUR TIMES, AND NONE OF IT WAS SHARED WITH THE NEXT HANDSET.
   =====================================================================================
   lockWords, graceFor, bootGraceFor and paceFor each asked `settings` for their own few keys,
   independently, every single beat -- the lock screen's words, the offline grace, the boot
   window, the pace. Two hundred company handsets beating through the same warm process paid
   for that four times over, on a table that changes a few times a year.

   BEFORE: byToken (1) + the devices write (1) + four separate settings reads (4) = 6 trips,
   every beat, forever. AFTER: byToken (1) + the write (1) + ONE combined settings read (1) on
   a cold cache, and the SECOND handset through the same warm process pays nothing for settings
   at all -- exactly the shape the teams role map already proved above. */
test('speed: the second handset does not re-read the settings table on its beat', async () => {
  const devices = [
    { imei: '350000000000001', item: 'A05', state: 'enrolled', state_reason: null,
      reported: 'unlocked', enrol_token: 'a'.repeat(32), holder: 'OFFICER ONE',
      issued_at: '2026-06-01T00:00:00Z', shift_server: null, shift_batch: null },
    { imei: '350000000000002', item: 'A05', state: 'enrolled', state_reason: null,
      reported: 'unlocked', enrol_token: 'b'.repeat(32), holder: 'OFFICER TWO',
      issued_at: '2026-06-01T00:00:00Z', shift_server: null, shift_batch: null },
  ];
  const settings = [
    { key: 'DEVICE_LOCK_BRAND', value: 'HOPE MICROCREDIT' },
    { key: 'DEVICE_HELP_PHONE', value: '0659077770' },
    { key: 'DEVICE_BEAT_SECONDS', value: '900' },
    { key: 'DEVICE_PENDING_BEAT_SECONDS', value: '25' },
    { key: 'DEVICE_OFFLINE_GRACE_HOURS', value: '336' },
    { key: 'DEVICE_BOOT_GRACE_MINUTES', value: '5' },
    { key: 'DEVICE_BOOT_GRACE_EVERY_HOURS', value: '24' },
  ];
  const c = counting({ devices, settings, device_events: [] });

  const beat1 = await deviceApi(c.db, 'dev_beat', [{ token: 'a'.repeat(32) }], NOW);
  const first = c.stat().trips;
  const beat2 = await deviceApi(c.db, 'dev_beat', [{ token: 'b'.repeat(32) }], NOW);
  const second = c.stat().trips - first;

  // Correctness first: the merge must not have changed a single answer on the wire.
  assert.equal(beat1.brand, 'HOPE MICROCREDIT');
  assert.equal(beat1.helpPhone, '0659077770');
  assert.equal(beat1.graceHours, 336);
  assert.equal(beat1.bootGraceMinutes, 5);
  assert.equal(beat1.nextBeatSeconds, 900);
  assert.deepEqual(beat2, { ...beat1, imei: beat2.imei },
    'both handsets read the identical settings off the identical warm cache');

  assert.ok(first <= 4, `${first} trips for the FIRST beat -- the settings reads should have merged into one`);
  /* The SECOND handset is the one that shows it: byToken (1) plus the write (1), and nothing
     at all for settings -- the warm cache from the first beat answers it for free. */
  assert.ok(second <= 2, `${second} trips for a warm handset's beat -- the settings table is being re-read`);
});

/* An admin edits DEVICE_LOCK_BRAND (or any setting) through settingSet, and the very next
   beat -- even on the SAME warm process, inside the memo's own TTL -- must see it. Proves the
   busting hook portal-core.js's settingSet calls (noteDeviceSettingsWritten) actually reaches
   device-core.js's own cache, which is a SEPARATE WeakMap from settingsCache/system-gate's. */
test('speed: an admin editing a DEVICE_ setting is seen on the very next beat, not after the TTL', async () => {
  const devices = [
    { imei: '350000000000003', item: 'A05', state: 'enrolled', state_reason: null,
      reported: 'unlocked', enrol_token: 'c'.repeat(32), holder: null, issued_at: null,
      shift_server: null, shift_batch: null },
  ];
  const t = { teams: [], access_codes: [], settings: [
    { key: 'DEVICE_LOCK_BRAND', value: 'HOPE MICROCREDIT' },
  ], roles: [], devices, device_events: [] };
  const db = fakeDb(t);
  const ADMIN2 = { code: 'A', name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'] };

  const before = await deviceApi(db, 'dev_beat', [{ token: 'c'.repeat(32) }], NOW);
  assert.equal(before.brand, 'HOPE MICROCREDIT');

  await portalApi(db, ADMIN2, 'settingSet', { key: 'DEVICE_LOCK_BRAND', value: 'HOOP FINANCE' }, NOW);

  const after = await deviceApi(db, 'dev_beat', [{ token: 'c'.repeat(32) }], NOW);
  assert.equal(after.brand, 'HOOP FINANCE',
    'the memo must be dropped on write, not merely wait out its TTL');
});

/* =====================================================================================
   shifted() WROTE THE ROW TWICE. ONE UPDATE, WITH THE SHIFT ORDER CLEARED IN THE SAME PATCH,
   COSTS ONE ROUND TRIP INSTEAD OF TWO -- with the pre-migration fallback kept exactly as
   narrow as beat()'s own (a column-not-found error, and nothing else, retries once).
   ===================================================================================== */
test('speed: shifted() clears the shift order in the same write, not a second one', async () => {
  const devices = [
    { imei: '350000000000010', item: 'A05', state: 'enrolled', state_reason: null,
      reported: 'unlocked', enrol_token: 'd'.repeat(32), holder: null, issued_at: null,
      shift_server: 'https://other.example', shift_batch: 'e'.repeat(32) },
  ];
  const c = counting({ devices, settings: [], device_events: [] });

  const out = await deviceApi(c.db, 'dev_shifted', [{ token: 'd'.repeat(32) }], NOW);
  const { trips } = c.stat();

  assert.equal(out.ok, true);
  const row = c.db._dump('devices').find(x => x.imei === '350000000000010');
  assert.equal(row.state, 'released');
  assert.equal(row.shift_server, null, 'the order is still cleared');
  assert.equal(row.shift_batch, null, 'the order is still cleared');
  const ev = c.db._dump('device_events').find(x => x.event === 'shifted');
  assert.ok(ev, 'the transition is still filed');

  // byToken (1) + ONE combined update (1) + the device_events insert (1) = 3, not 4.
  assert.ok(trips <= 3, `${trips} trips for shifted() -- the shift order is being cleared in a second write`);
});

test('speed: shifted() still works pre-migration, when shift_server/shift_batch do not exist yet', async () => {
  const devices = [
    { imei: '350000000000011', item: 'A05', state: 'enrolled', state_reason: null,
      reported: 'unlocked', enrol_token: 'f'.repeat(32), holder: null, issued_at: null },
  ];
  const db = fakeDb({ devices, settings: [], device_events: [] },
    { missingColumns: { devices: ['shift_server', 'shift_batch'] } });

  const out = await deviceApi(db, 'dev_shifted', [{ token: 'f'.repeat(32) }], NOW);
  assert.equal(out.ok, true, 'the state transition must not fail just because the migration has not run');
  const row = db._dump('devices').find(x => x.imei === '350000000000011');
  assert.equal(row.state, 'released');
  const ev = db._dump('device_events').find(x => x.event === 'shifted');
  assert.ok(ev, 'the transition is filed even without the shift columns');
});

/* =====================================================================================
   HOPE LOAN'S OWN BUDGETS.
   =====================================================================================
   A second system on the same deployment is a second system on the same connection pool, so
   it gets the same discipline rather than a pass for being new. These are the screens an
   admin opens while HOPE PMO is carrying three hundred officers, and every one of them is a
   filtered read on its own schema with a stated ceiling.

   The budgets are deliberately tight -- most of these screens are ONE query -- because that is
   what they cost today and the point of writing it down is to notice the day one of them
   stops being one query. */
const LOAN_ADMIN = { code: 'A', name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'upload'] };

/** A sandbox with enough in it that a careless read shows up: 400 customers, 400 loans spread
    across every stage, 400 payments. Small next to the real book on purpose -- a read whose
    SHAPE is wrong is wrong at any size, and these tables are meant to stay modest. */
function loanBook() {
  const stages = ['unassigned', 'assigned', 'unassessed', 'pending_approval', 'approved', 'disbursed', 'funded'];
  return {
    customers: Array.from({ length: 400 }, (_, i) => ({
      id: 'c' + i, docket: '9-190-' + String(i).padStart(6, '0'),
      full_name: 'CUSTOMER ' + i, mobile: '7' + String(10000000 + i), team: TEAMS[i % 40],
    })),
    loans: Array.from({ length: 400 }, (_, i) => ({
      id: 'l' + i, customer_id: 'c' + i, loan_id: '9190' + String(i).padStart(6, '0') + '1',
      docket_no: '9-190-' + String(i).padStart(6, '0'), full_name: 'CUSTOMER ' + i,
      team: TEAMS[i % 40], stage: stages[i % stages.length], track_no: '1',
      requested_amt: 300000, team_recomm: 300000, principal_amt: 300000, net_disbursed: 300000,
    })),
    payment_imports: Array.from({ length: 400 }, (_, i) => ({
      id: 'p' + i, batch: 'PAY-1', ref: '9190' + String(i).padStart(6, '0') + '1',
      amount: 34000, imported_at: '2026-08-18T09:00:00Z',
    })),
    complaints: [], reversals: [], disbursement_windows: [], carriers: [],
    manual_adjustments: [], assessments: [], guarantors: [], loan_events: [], assessment_plans: [],
  };
}

/* [label, fn, args, trips, rows] -- rows counts what came BACK, so a filtered read that still
   drags the whole table is caught even though it is only one trip. */
const LOAN_BUDGETS = [
  ['pipelineSummary', 'pipelineSummary', {}, 3, 900],
  ['managerQueue', 'managerQueue', {}, 2, 400],
  ['teamQueue', 'teamQueue', {}, 2, 400],
  ['creditQueue', 'creditQueue', {}, 2, 400],
  ['seniorQueue', 'seniorQueue', { tier: 'gmo' }, 2, 400],
  ['disburseQueue (+window)', 'disburseQueue', {}, 3, 400],
  ['financeBankReport (+window)', 'financeBankReport', {}, 3, 400],
  ['reversalsList', 'reversalsList', {}, 3, 400],
  ['paymentsList', 'paymentsList', {}, 2, 500],  // capped in the query, never the whole table
  ['complaintsList', 'complaintsList', {}, 2, 100],
  ['carriersList', 'carriersList', {}, 2, 100],
  /* THE SEARCH IS THE ONE THAT MATTERS. It used to read the WHOLE customers table and filter
     in JavaScript; the row budget here is what makes that impossible to reintroduce quietly --
     400 customers exist and a search may bring back at most a capped handful. */
  ['csSearch', 'csSearch', { q: 'CUSTOMER 7' }, 2, 30],
  // Two trips, not one: LOAN_ADMIN holds every team (teams: null), so the list also reads
  // the teams register once to offer the team pivot ("as we always pivot") -- a code granted
  // specific teams pays only the one trip, its list coming off its own access code. An empty
  // book has nothing to prune, so this is the floor.
  ['assessmentPlanList', 'assessmentPlanList', {}, 2, 50],
];

for (const [label, fn, args, tripBudget, rowBudget] of LOAN_BUDGETS) {
  test(`speed [hopeloan]: ${label} stays within ${tripBudget} trips and ${rowBudget} rows`, async () => {
    const c = counting(loanBook());
    await loanApi(c.db, LOAN_ADMIN, fn, args);
    const { trips, rows } = c.stat();
    assert.ok(trips <= tripBudget, `${label} took ${trips} round trips (budget ${tripBudget}).`);
    assert.ok(rows <= rowBudget, `${label} read ${rows} rows (budget ${rowBudget}).`
      + '\n  A filtered read is ONE trip and can still drag a whole table.');
  });
}

/* REGISTRATION MUST NOT COST A TABLE SCAN. nextSerial used to page the whole customers table
   simply to length it -- one request per thousand rows, on every single registration, to learn
   a number Postgres already knows. It is a head-only count now, and this is what keeps it one. */
test('speed [hopeloan]: registering a customer does not scan the customers table', async () => {
  const c = counting(loanBook());
  await loanApi(c.db, LOAN_ADMIN, 'csRegister',
    { full_name: 'NEW PERSON', mobile: '0715000123', team: TEAMS[0], amount: 300000 });
  const { rows } = c.stat();
  assert.ok(rows <= 20, `registration read ${rows} rows -- the serial is scanning the table again`);
});

/* =====================================================================================
   FUNDING A BATCH, AND IMPORTING PAYMENTS, MUST COST A HANDFUL OF ROUND TRIPS -- NOT ONE
   PER LOAN OR PER REF.
   =====================================================================================
   financeMarkFunded used to cost 3 round trips PER LOAN (mustLoan, the update, the event
   insert), run one loan at a time; financeImportPayments used to call closeIfFullyPaid_ once
   per DISTINCT ref among the imported rows, each of those costing up to 4 more round trips of
   its own -- an import of 150 distinct loans could cost over 600. Both are now one read, one
   write and one event insert for the WHOLE batch (financeImportPayments also pays the one
   insert that lands the payment rows themselves). Measured at 3 and 5 round trips; the budgets
   below sit a little above that, and the point of asking twice, at two very different batch
   sizes, is to prove the cost is FLAT rather than merely under budget once. */
function fundableLoans_(n) {
  return Array.from({ length: n }, (_, i) => ({
    id: 'fb' + i, loan_id: 'FBREF' + i, docket_no: 'FB-' + i, full_name: 'C' + i, team: TEAMS[i % 40],
    stage: 'disbursed', principal_amt: 300000, net_disbursed: 300000, loan_amt: 408000,
  }));
}
test('speed [hopeloan]: financeMarkFunded on a batch stays flat as the batch grows', async () => {
  const loans20 = fundableLoans_(20);
  const c20 = counting({ loans: loans20, loan_events: [] });
  await loanApi(c20.db, LOAN_ADMIN, 'financeMarkFunded', { loan_ids: loans20.map(l => l.id) });
  const s20 = c20.stat();
  assert.ok(s20.trips <= 6, `funding 20 loans took ${s20.trips} round trips (budget 6, measured 3).`);

  const loans200 = fundableLoans_(200);
  const c200 = counting({ loans: loans200, loan_events: [] });
  await loanApi(c200.db, LOAN_ADMIN, 'financeMarkFunded', { loan_ids: loans200.map(l => l.id) });
  const s200 = c200.stat();
  assert.equal(s200.trips, s20.trips, 'ten times the loans must not cost more round trips');
});

function fundedLoansForImport_(n) {
  return Array.from({ length: n }, (_, i) => ({
    id: 'ib' + i, loan_id: 'IBREF' + i, docket_no: 'IB-' + i, full_name: 'C' + i, team: TEAMS[i % 40],
    stage: 'funded', principal_amt: 300000, net_disbursed: 300000, loan_amt: 100000,
  }));
}
test('speed [hopeloan]: financeImportPayments across many distinct refs stays flat', async () => {
  const loans50 = fundedLoansForImport_(50);
  const rows50 = loans50.map((l, i) => ({ ref: l.loan_id, amount: 100000, trans_no: 'T' + i, paid_at: '2026-01-05' }));
  const c50 = counting({ loans: loans50, payment_imports: [], loan_events: [] });
  await loanApi(c50.db, LOAN_ADMIN, 'financeImportPayments', { rows: rows50 });
  const s50 = c50.stat();
  assert.ok(s50.trips <= 10, `importing 50 refs took ${s50.trips} round trips (budget 10, measured 5).`);

  const loans150 = fundedLoansForImport_(150);
  const rows150 = loans150.map((l, i) => ({ ref: l.loan_id, amount: 100000, trans_no: 'T' + i, paid_at: '2026-01-05' }));
  const c150 = counting({ loans: loans150, payment_imports: [], loan_events: [] });
  await loanApi(c150.db, LOAN_ADMIN, 'financeImportPayments', { rows: rows150 });
  const s150 = c150.stat();
  assert.equal(s150.trips, s50.trips, 'three times the distinct refs must not cost more round trips');
});

/* =====================================================================================
   THE RE-UPLOADED WEEK, WHICH IS THE ORDINARY WEEK.
   =====================================================================================
     "commissions - Imeshindikana / Seva haijibu ndani ya sekunde 45"

   Every budget above is measured on a book where each deck was uploaded exactly once, and the
   live book is not that book: 440 of the commission week's 513 decks had been uploaded more
   than once, 109,375 of its 118,494 raw rows sitting in the losing copies. A guard that never
   sees a re-upload cannot see the cost of one, and this is where the screen actually broke.

   So: the same book with every defaulter deck sent twice -- the raw table doubled, not one
   figure changed, because the second file supersedes the first. What must NOT double is what
   crosses the wire. The commission screen now reads SUMMED deck rows from the totals path,
   like the dashboard, so a second upload costs one more summed row per team per deck instead
   of a second whole book of customers.

   WITHOUT THE MIGRATION IT DOES DOUBLE, and that is honest rather than hidden: the totals are
   then folded here from the raw rows, every copy is read, and pickLatestBatch drops the losers
   on arrival -- exactly as every other board behaves on an un-migrated database. Both are
   measured. */
function reuploadedBook() {
  const t = bigBook();
  /* The correction: same rows, later batch, later created_at. Sent AFTER, so it wins -- and
     with different arrears, so a path that read the wrong copy would be caught by the portal
     suite's equivalence test rather than only by a row count. */
  t.defaulter_snapshots = t.defaulter_snapshots.flatMap(r => [r,
    { ...r, arrears: r.arrears - 10, upload_batch: r.upload_batch + '-fix',
      created_at: String(r.created_at).replace('T04:', 'T09:') }]);
  return t;
}

const REUPLOAD_WORLDS = [
  ['migration not run yet', undefined],
  ['team-day totals', { rpc: { ...SNAPSHOT_TOTALS_RPC, ...LOAN_STAGE_RPC, ...STORAGE_USAGE_RPC, ...LOAN_TOTALS_RPC } }],
];

test('speed: a week uploaded twice is not read twice', async () => {
  const cost = async opts => {
    const once = counting(bigBook(), opts);
    await portalApi(once.db, ADMIN, 'commission', {}, NOW);
    const twice = counting(reuploadedBook(), opts);
    await portalApi(twice.db, ADMIN, 'commission', {}, NOW);
    return twice.stat().rows - once.stat().rows;      // what the second copy cost to read
  };
  const plain = await cost(REUPLOAD_WORLDS[0][1]);
  const migrated = await cost(REUPLOAD_WORLDS[1][1]);
  /* WITHOUT THE FUNCTION the second copy is read in full, and that is the honest fallback --
     stated as a floor so this test fails loudly if the fixture stops re-uploading anything and
     the comparison below quietly becomes 0 < 0. */
  assert.ok(plain > 3000,
    `the un-migrated path reads every copy, as it always did: ${plain.toLocaleString()} extra rows`);
  assert.ok(migrated < plain / 4,
    `the superseded copies should not cross the wire: the second upload cost ` +
    `${migrated.toLocaleString()} rows with the totals function and ${plain.toLocaleString()} without.` +
    `\n  If this rose, something on the commission screen is reading raw defaulter rows again.` +
    `\n  It should read nothing but the summed deck rows the dashboard reads.`);
});

/* CUSTOMERS WHO LEFT THE DAY'S CURRENT DECK COST NOTHING TO KEEP (handbook Part 87).
   "how comes tou said 'should disappear.' yet we are fighting allover to say cleared people
   shouldnt dissapear for verifications" -- the owner, 16 Nov 2026. A customer on a day's initial
   deck that the day's current deck no longer names now stays on the day's report, the leader's
   card, the week and the Expected Defaulters tab as recovered, and on the phone's own list. The
   rule is arithmetic over the two decks every one of those screens already reads (the day's own
   initial rows, whole, and its current ones), so twenty-five more customers must not be one more
   round trip on any of them. Measured with and without the twenty-five, in the migrated world.
   The row budgets above are unchanged. */
test('speed: customers who left the day\'s current deck are not one more round trip on the Exp.Def screens', async () => {
  const book = withLeavers => {
    const t = bigBook();
    t.teams = [{ team: 'TEAM01', gmo: 'GMO 1', manager: 'MGR 1', bike: 'BIKE 1', recovery: 'REC 1', expected: 'EXP 1' }];
    t.settings.push({ key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_BUCKET_DAYS', value: '2' });
    const R = (ref, arrears, type, date, wd) => ({ ref, full_name: 'C' + ref, contact: '0714' + ref, team: 'TEAM01', arrears,
      status: 'Defaulter', ds: '2/6', dc: 2, days_elapsed: 1, disb_date: '2026-07-21', snapshot_type: type, weekday: wd,
      snapshot_date: date, upload_batch: 'b' + type + date, created_at: date + (type === 'initial' ? 'T04:00:00Z' : 'T18:00:00Z') });
    t.defaulter_snapshots = [['MON', '2026-07-20'], ['TUE', '2026-07-21'], ['WED', '2026-07-22'], ['THU', '2026-07-23'], ['FRI', '2026-07-24']]
      .flatMap(([wd, date]) => {
        const rows = [];
        for (let i = 0; i < 40; i++) rows.push(R('K' + i, 1000, 'initial', date, wd), R('K' + i, 600, 'current', date, wd));
        if (withLeavers) for (let i = 0; i < 25; i++) rows.push(R('L' + i, 900, 'initial', date, wd));    // on the morning deck, not on the evening's
        return rows;
      });
    return t;
  };
  const world = { rpc: { ...SNAPSHOT_TOTALS_RPC } };
  const screens = [['the report, a day', 'expdfReport', {}], ['the report, a week', 'expdfReport', { period: 'week' }],
    ['the card behind a name, a day', 'expdfLeader', { role: 'BIKE', leader: 'BIKE 1' }],
    ['the card behind a name, a week', 'expdfLeader', { role: 'BIKE', leader: 'BIKE 1', period: 'week' }],
    ['the Expected Defaulters tab', 'expectedDefaulters', {}]];
  for (const [label, fn, args] of screens) {
    const a = counting(book(false), world), b = counting(book(true), world);
    const without = await portalApi(a.db, ADMIN, fn, args, NOW), withL = await portalApi(b.db, ADMIN, fn, args, NOW);
    assert.equal(b.stat().trips, a.stat().trips, `${label}: ${b.stat().trips} round trips with the customers who left the current deck, ${a.stat().trips} without -- the rule must not cost a read`);
    // ... and the comparison is not vacuous: the twenty-five really are on the screen (a report counts its customers; a card and the tab list them).
    const listed = x => fn === 'expdfReport' ? x.totals.customers : new Set(JSON.stringify(x).match(/"ref":"[KL]\d+"/g) || []).size;
    assert.equal(listed(without), 40, label + ': forty customers without');
    assert.equal(listed(withL), 65, label + ': the twenty-five who left the current deck are listed with them');
  }
});
