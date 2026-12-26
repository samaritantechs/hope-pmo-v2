# Report payloads — what an integration can read from HOPE PMO

**Who this is for:** whoever is wiring another system to read HOPE PMO's reports. It answers
one question: *which calls return which report, and what is in the answer.*

Everything below was produced by calling each function against the test fixture and writing
down the top-level keys. It is a map of the answers, not a contract carved in stone: a row's
exact fields can grow as screens grow, and an integration should read the keys it needs and
ignore the rest.

---

## 1. How every report is asked for

There is **one door** for the whole portal:

```
POST https://<your-deployment>/api/portal
Content-Type: application/json

{ "code": "<an access code>", "fn": "<function name>", "args": { ... } }
```

- `code` is an ordinary access code from Settings → Access codes. **Make one for the
  integration**, with the tabs it needs and — this is the important part — the **teams it may
  see**. Team scoping is enforced on the server for every function: a code scoped to three
  teams gets three teams' figures back, whatever it asks for. A code with `teams` empty sees
  everything (that is what an admin's code is).
- `fn` is one of the names in section 3.
- `args` is optional. Every function accepts `{}` and answers for *today / this week*.
- The answer is JSON. `workspace` rides on every answer and is always `"pmo"` for these
  reports.
- The system has an **open/closed switch** (Settings). While closed, non-admin codes get a
  refusal — the integration's code should be told about this, or given admin rights.

Dates are `yyyy-mm-dd`, weeks are named by their **Monday**, months by `yyyy-mm`. Money is
in TZS as plain numbers. Percentages are numbers already rounded to one decimal (`63.2`), or
`null` when the question could not be asked (nothing expected, no deck paired) — **`null` is
never `0`** anywhere in these reports; treat it as "not measured".

The same rules of arithmetic apply everywhere and are written down once each:

| Figure | Rule | Where it lives |
|---|---|---|
| Recovery on a day | the day's INITIAL deck total minus the same day's CURRENT deck total, per team | `api/_lib/snapshot-totals.js` — `recoveryByTeam` |
| Recovery % (dashboard, Orodha, commission, presentation) | the day's recovered ÷ **that day's own** uncollected (leo); Saturday and Sunday have no collection sheet, so no percentage; the week ÷ Mon–Fri's | `dashboardFull` recTrend, `commission`, `officerBoards` |
| Recovery % (phone strip, leader reports) | Monday ÷ Monday's uncollected · Tue–Fri ÷ **yesterday's** (jana) · Sat/Sun ÷ the week's | `api/_lib/recovery.js` — `recoveryDenominator` |
| Collection % | collected ÷ expected, per day, ratio of sums over a range | everywhere |
| Which upload counts | the latest upload batch **per team** within a date | `api/_lib/snapshots.js` — `pickLatestBatch` |
| Customer-service registration | TRACK# reads 1 **and** CREATED BY is on the call-agents roster | `api/_lib/portal-core.js` — `csRule_` |

---

## 2. The reports directors usually want

If the integration is for management reporting, these five carry almost everything:

| Ask | `fn` | `args` |
|---|---|---|
| The dashboard (cards, four weekday trends, team table) | `dashboardFull` | `{ weekOf }` optional |
| The weekly report (Mon–Fri strip, per-team sections) | `weekly` | `{ weekOf }` optional |
| The month report (week-by-week rows, agents, leaders) | `monthReport` | `{ weekOf }` — any date in the month |
| Commission (three schemes, per officer) | `commission` | `{ scope: "week" \| "month", weekOf, month }` |
| The presentation boards (per-officer, per-analyst, calls) | `officerBoards` | `{ weekOf }` optional |

The rest of section 3 is the long list.

---

## 3. Every report function, its arguments, and the shape of its answer

`[…]` means a list of rows with those fields; `{…}` an object. Only top-level keys and the
first row's fields are shown.

### dashboard — the phone's summary (small)
args: none · answer: `totals{…}`, `teams[{team, expectedAmount, collected, uncollected, recovered, defaulterArrears, defaulterCustomers, salesAmount, receivedAmount}]`, `asOfWeekday`, `period`, `dates{…}`

### dashboardFull — the portal dashboard
args: `weekOf` (any date; snaps to that Monday) · answer: everything in `dashboard` plus
`weekOf, weekEnd, weekday, asOfDate, pastWeek, weekFuture, weekRequested, dailyTarget, weeklyTarget, teamCount`,
`perf{salesPct, colPct, recPct, avgPct, dSales, dCol, dRec …}`,
`cards{curArrears, initArrears, recovered, defaulters, defaultersInitial, cleared, salesWeek, salesLoans, abnormal, abnormalAmount, uncollectedToday}`,
`appsTrend[{weekday, date, unassigned, assigned, apps, amount}]` (Mon–Sun),
`salesTrend[{weekday, date, amount, loans, pct}]` (Mon–Sat),
`colTrend[{weekday, date, expected, collected, uncollected, uploaded, pct}]` (Mon–Fri),
`recTrend[{weekday, date, from, to, recovered, uncollected, basis, basisDates, dayUncollected, unrecovered, uploaded, pct, full}]` (Mon–Sun),
`recTrendTotal{recovered, uncollected, unrecovered, pct}`,
`funnel[{stage, count}]`,
`teamPerf[{sn, team, branch, recovery, gmo, manager, opm, bike, credit, expected, collection, initArrears, curArrears, recovered, tSalesPct, mSalesPct, tEColPct, mEColPct, tColPct, mColPct, tRecPct, mRecPct, tAvg, mAvg, recBasis, uncolMon, uncolYest, uncolWeek, …}]`,
`paired`, `monthReady`

### monthStrip — the month so far, for the phone's notification bar (handbook Part 190)

Asked by the installed app's own background code (never by a page), about twice an hour for a signed-in handset. No arguments. Open to whoever may read
`dashboardFull` (the Dashboard or the Presentation tab), for their own teams only; a lost phone's code is refused with 503 before the function is looked up.

```
{ ok: true,
  ready,                 // false = "not yet" (the company's reading was not there in time, or its month is still filling): the app keeps what it shows
  month, asOf,           // "2026-12", "2026-12-01" (East Africa day)
  sales, early, col, rec,   // whole percentages, or null where nobody measured the figure: the JUMLA of the person's own Orodha, month side
                            //   (M.Sales, M.ECol, M.Col, M.Rec: the ratio of the teams' amounts added up, rounded as the boards round)
  title,                 // the bar's first line: "Sales 84% · ECol 91% · Col 97% · Rec 118%" (a dash for a figure not known); "" = show the plain line
  text,                  // its second line: "HOPE PMO · mwezi huu / this month"
  big,                   // what it says pulled open: whose month it is (your teams / the whole company)
  why,                   // "" | "late" | "filling" | "no-teams" | "nothing"
  again }                // seconds until the app should ask again: 1800 when the figures are settled; else when the next reading may be there
                         //   (300, then 600, 1200, 1800 while nothing settles: Part 190, addendum 1)
```

It never carries an amount, a team's name or a customer. The function reads no table of its own (the request still signs in at the door, as a position
report does): the company's Orodha rows are kept in memory for the whole process (refreshed by every whole-book viewer's dashboard, else by one computation
of the strip's own at most once in half an hour), and a request adds its own teams' rows up. **A reading is handed out as settled only when a second one,
at least three minutes after it, agrees with it** (a deck being uploaded in slices is otherwise read half written); until then the last settled reading
is handed out, or, on a process that holds none, the unconfirmed one with `again` 300.

### weekly — the weekly report
args: `weekOf` · answer: `weekOf, weekEnd, pastWeek, weekFuture, weekRequested, hasMonday, hasWeekEnd, weekEndDate, perTarget, teamCount`,
`days[{date, weekday, customers, expected, collected, uncollected, pct, recovered, received}]` (Mon–Fri),
`teams[{team, branch, lead, sales, salesPct, expected, collected, adjusted, uncollected, collPct, recovered, recPct, …}]`,
`teamTotals{…}`, `teamRows[{team, opm, recovery, gmo, manager, credit, expected, bike}]`, `leadCols[]`, `totals{…}`

### monthReport — the month, week by week
args: `weekOf` (any date inside the month) · answer: `month, monthStart, monthEnd, weekOf, weekEnd, asOfDate, pastWeek, ledgerReady`,
`cards{…}`, `rows[{week, from, to, started, sales, loans, salesPct, expected, collected, colPct, uncollected, recovered, recPct, perf, …}]` (one per week),
`totals{…}`,
`agents{rows[{id, names, unassigned, assigned, advanced, total, amount}], total, totals{…}, excluded{noTrack, repeat, notAgent[{id, n}]}}` (customer service, strict rule),
`leaders[{sn, role, roleKey, name, teams, sales, salesPct, ecolPct, colPct, recPct, avgPct, avgOn}]`, `leaderRoles[]`,
`teamTrend{weeks[{key, week, from, to, started}], sales[{sn, team, branch, W1, W2, …, avg, on}], collection[…], recovery[…], weeklyTarget}`

`teamTrend` is the good-and-bad teams board: one row per team, one field per week of the month keyed
`W1`…`Wn` (the same weeks as `rows`), ranked by `avg` — the mean of the weeks that were measured, with `on`
saying how many. Sales divides by the team's own `weeklyTarget`, collection by that week's expected,
recovery by its uncollected over the days a deck actually paired. A week that was not measured is `null`,
never `0`, and stays out of the average.

### callAgents — the dashboard's customer-service card
args: `weekOf` · answer: `weekOf, weekEnd, pastWeek`, `rows[{id, names, unassigned, assigned, total, amount}]`, `count`,
`totals{unassigned, assigned, total, amount}`, `excluded{noTrack, repeat, notAgent[{id, n}]}`, `unnamed[]`, `agents[]` (the roster).
The week Mon–Sun by UPLOAD date, unassigned and assigned stages, the strict rule (TRACK# 1, created by a roster agent).

### creditInfo — the CREDIT INFO REPORT
args: none · answer:
`headers[]` (the column headings, in order), `keys[]` (the row key behind each heading, same order),
`rows[{ref, full_name, contact, guarantor_name, guarantor_contact, branch, team, analyst, paid, ds, days, status, initArr, curArr, recovered, state, balance, principal, disb_date}]`, `count`,
`stats{totals{customers, initArr, curArr, recovered, balance, principal, cleared, reduced, stat, bad, success}, byState[{state, customers, curArr, recovered}], byAnalyst[…], byBranch[…], byTeam[…], c16}`,
`asOf` (the current deck's date), `baselineDate`, `usedMondayBaseline`, `hasCurrent`, `hasBaseline`, `threshold`.

One row per customer on the latest CURRENT defaulter deck the calling code may see, biggest debt first.
`state` is one of `Cleared` / `Reduced` / `Bad` / `Static`, measured against the baseline — Monday's initial
deck, or the latest one where Monday is missing, and `usedMondayBaseline` says which. `analyst` is the team's
credit analyst by name, `(unassigned)` where the team names nobody. `c16` counts the rows still inside
count 1–6. Needs the **Credit Analysts** tab. Build a workbook by walking `keys` against each row, so a
column added to the report needs no change at the reader's end. The same answer feeds the Upload page's
**Credit info report** download and the portal's **Credit Info · takwimu** pane.

### deviceList · deviceHistory — the company phone register
`deviceList` args: `q` (IMEI, holder name, team or model), `state`, `refused` (see below), `shiftPartner` (see below) · answer:
`ready, rows[{imei, item, holder, team, role, issuedAt, state, reason, by, at, reported, lastSeen, battery, android,
appVersion, reportedImei, lat, lng, locAcc, locAt, lockState, neverSeen, stale, lockedNeverSpoke, shiftPending, shiftTo,
origin}]`,
`total`, `q`, `searching`, `refused[{imei, at, tries, onRegister}]`, `shiftPartner`,
`counts{enrolled, locked, lockPending, released, lost, neverSeen, stale, lockedNeverSpoke, shiftPending, issued, inStore}`.
`deviceHistory` args: `imei` · answer: `found, device{…}, events[{event, from, to, reason, actor, at}]`.
`deviceShift` args: `imeis`, `server` (the other office's own address, `https://…`), `batch` (32 hex, minted by **that** office's
own `deviceEnrol`) · answer: `ordered, alreadyReleased, unknown, server`. Needs **Kufunga simu** only — see below.

`state` is the office's intent (`enrolled` / `locked` / `released` / `lost`); `reported` is the handset's own word for what it
is doing. `lockState` compares them: `done`, `pending` (ordered, not yet confirmed) or `unknown`. `ready: false` means the
register's tables have not been created — the answer carries a `note` naming the migration. The enrolment token is never on
this payload; it is fetched one phone at a time through `deviceToken`.

`refused` is asked for only by the Locking pane and is empty otherwise: it costs one extra read and only the pane that enrols
has anything to explain. It lists handsets that asked to enrol in the last 24 hours and were turned away, **by the IMEI the
handset reported for itself** — which is the number no other screen can show. `onRegister: false` means that IMEI was never
enrolled, so whatever was pasted at the bench was a different number; `true` means the command carried a stale batch and a
fresh one from **+ Sajili simu** fixes it. A claim against a batch the office never minted, or one over a day old, is refused
with nothing recorded at all.

`shiftPending` / `shiftTo` reflect a `deviceShift` order sitting unconfirmed on the row: the handset clears both itself the
moment it claims a token at the other office (`dev_shifted`, see `docs/DEVICE-LOCKING.md` §9). See that section for the whole
mechanism — no wipe, no cable, the phone never gives up Device Owner. `origin` is the other office's name (`HOOP`) on a row
that office handed over through `/api/shift-batch` (enrolled by `SHIFT:HOOP`), `null` on anything enrolled here; the panes
print it in *Held by* while the row has no holder, so Hoop's sold stock does not read as phones in the store.

`shiftPartner` is asked for only by the Locking pane (the only one that can order a shift) and is `null` otherwise. It is
`DEVICE_SHIFT_PARTNER` or the built-in default (`https://hoop-pmo.vercel.app`) — the address the Hamisha / Shift drawer opens
on, so nobody types it. The drawer's own automatic batch fetch (a saved access code for the other portal, held in this
browser's `localStorage` only) is a client-side call to that address, not a server-to-server one — see §9.

Needs **Kufunga simu** or **Kufungua simu**. The writes
(`deviceEnrol`, `deviceIssue`, `deviceSetState`, `deviceDelete`) are gated on the state being asked for — see
`docs/DEVICE-LOCKING.md`.

### commission — the three pay schemes
args: `scope` = `"week"` (default) or `"month"`; `weekOf` for a week, `month` (`yyyy-mm`) for a month · answer:
`scope, from, to, weekOf, weekEnd, asOfDate, pastWeek, weekFuture, month, monthEnd, weekday, date, me, isAdmin`,
`weeks[{key, from, to}]` — `WK` for a week; `W1…Wn` for a month,
`recBoard[{officer, teams, recovered, base, pct, band, commission, weekRecovered, weekBase, weekPct, weekCommission, records[…], pctJ3, recJ3, tzsJ3 … pctWK/recWK/tzsWK}]` (month: `pctW1/recW1/tzsW1 …`),
`colBoard[{officer, teams, pct, paid, over, n, commission, weekPct, weekPaid, weekOver, weekN, weekCommission, days[…], pctJ3, nJ3, ctzsJ3 …}]` (month: `pctW1, nW1, ctzsW1 …`),
`pmo[{officer, teams, teamList, customers, expected, collected, uncollected, pct, band, commission, weekExpected, weekCollected, weekUncollected, weekPct, weekCommission, weekDays[…], pctJ3, tzsJ3 …, prevWeekPct, isLeader, bonus}]` (month: `pctW1, tzsW1 …`),
`recoveryBands[]`, `recoveryBelow{}`, `pmoBands[]`, `pmoRole`, `pmoBonus{…}`, `pmoDiag{…}`, `pmoTotals{…}`, `recDiag{…}`,
`paidTzs, overTzs, payText`,
`day[{officer, recovered, recComm, paid, over, colComm, pmoComm, total, pct, teams}]`, `week[…same…]`,
`teams` on every row is HOW MANY TEAMS THE OFFICER HOLDS, their whole load whatever the viewer's own teams (Part 193): on `recBoard` and `colBoard` the teams that name the officer in that column of Teams & Staff; on `pmo` the teams on the access code (as it always was); on `day` and `week` every team the person holds under any of the three schemes, a team counted once. No read is added for it.
`totals{day, week, recovered, split{recDay, colDay, pmoDay, recWeek, colWeek, pmoWeek}}`

Only an admin code sees every officer; any other code sees its own row.

### officerBoards — the presentation
args: `weekOf` · answer: `weekday, weekOf, today, deckWarning, initialCount, currentCount, weekUncollected`,
`earlyToday[]`, `earlyWeek[{sn, officer, uncollected, paidOver, teams, expected, collected, pct}]` (initial sheets), `earlySource, earlyDate`,
`recToday[{officer, initial, current, uncollected, debtCrisis, recovered, pct}]` (uncollected is the day's own, the figure pct divides by), `recWeek[…]`,
`creditToday[]`, `creditWeek[{analyst, apps, amount, salesPct, recPct, perf}]`,
`callToday[{agent, team, calls, dials, duration, portfolio, customers, unit, connectPct, portfolioPct, pfCalls, pfDials, pfPct}]` (every list of the three, `callToday`, `callWeek` and `callWeekWorst`, is ranked by calls — `pfCalls`, the portfolio numbers spoken to, the busiest first — then by portfolio talk time (`duration`) and then by portfolio dials (`pfDials`); `callWeekWorst` is `callWeek` the other way up: the HOPE Calls slide reads `callToday` down and marks the first six and the last six. `pfCalls` is the number of PORTFOLIO numbers — a customer's, a guarantor's or one recorded under "Ana namba nyingine", what the phone stamped `portfolio` — that one of the officer's dials spoke to for longer than the setting "Minimum seconds to count a call" (`callsReachMin`), a number once a day; `pfDials` is every dial to a portfolio number, answered or not; `pfPct` is `pfCalls` out of `portfolio`. They are `null`, and the answer carries `callsPfNote` (the file to run: `db/RUN-ME-092`), until the database function is that file's; the list is then ranked by `duration` then `calls`, as it was on 25 Nov), `callWeek[…]`, `callWeekWorst[…]`,
`csToday[]`, `csWeek[{agent, id, unassigned, assigned, brought, amount}]`, `csExcluded{today{…}, week{…}}`,
`pmo[]`, `pmoBasis, pmoBasisLabel`, `fuStatus[{status, customers, arrears, pct}]`, `fuTotal`

### leaderReports — per leader, per team
args: none · answer: `weekday, date, paired, note, rows[{team, initArrears, curArrears, initCust, curCust, recovery, gmo, manager, branch, recovered, cleared, progress}]`,
`sections[{role, label, rows, totals, unstaffed}]`, `segments[{id, metric, role, roleLabel, metricLabel, dflt, label, dayKeys, amtKeys, dayDates, basis, groups, …}]`, `segDays{…}`, `segRoles[]`, `segMetrics[]`, `totals{…}`

### teamProgress
args: none · answer: `weekday, date, paired, rows[{team, initArrears, curArrears, initCust, curCust, recovery, gmo, manager, branch, recovered, cleared, progress}]`, `note`

### callReport — HOPE Calls, the officers' phones
args: `from, to, team, leader, user` · answer: `from, to, keepFrom, ok, scope, leader, user`,
`byDay[{day, officer, team, calls, dur, pf, npf, pfCalls, pfDials}]`,
`users[{name, team, branch, position, phone, calls, duration, portfolio, nonPortfolio, ratio, uniqCustomers, days, pfCalls, pfDials, pfExpected, pfDefaulter, …}]`,
`teams[{team, branch, manager, calls, duration, portfolio, nonPortfolio, ratio, pfCalls, pfDials}]`,
`byCategory[{category, calls, duration, connected, connectRatio}]`, `byOutcome[{outcome, calls, duration}]`, `totals{…, pfCalls, pfDials}`, `leaders[{name, position, teams}]`,
`rule, ruleNote, rulePf, ruleNotePf, reachKnown, reachMin`, `namesNote` (only when there is something to say), `staffIdRule` (only when officers are listed by staff ID), `users[].old` (only on an old-registrations line)

Since 1 Dec 2026 (handbook Part 186) the report carries, beside every figure it always had, the two the phone's Ripoti is counted by: **`pfCalls`** = the portfolio numbers SPOKEN TO for longer than the minimum seconds (a number once a day), **`pfDials`** = every dial to a portfolio number; officers also carry `pfExpected` and `pfDefaulter` (those customers by list). All are made by `callPortfolioFigures`, the one definition the Presentation's HOPE Calls slide reads. **`pfCalls`, `pfExpected` and `pfDefaulter` are `null` (never 0) where the database is behind the reached rule** (`db/RUN-ME-088` not run; `reachKnown: false`, `ruleNotePf` names the file); `pfDials` is always known. `rulePf` is the phone's rule in words. `teams[].manager` is the name Teams & Staff holds for the team (`null` where the cell names nobody: a dash, N/A, "NO MANAGER"); `branch` is still sent.

Since 13 Dec 2026 (handbook Part 215) **the report lists the officers who signed in with their staff ID, under HR's name** (the owner: "those who login already by ID - those are the right ones to appear"). An officer's registration that carries the staff ID its sign-in proved (`call_users.staff_id`), where HR's registry (`staff_registry`) holds that ID, is shown under the registry's CURRENT name: `users[].name` and `byDay[].officer` are that name, **one line a staff member** however many registrations carry their ID (figures added; `team` and `phone` are those of the registration that synced last). **Nothing is read off a phone number or a device id.** Every other officer's registration (no staff ID, or one the registry no longer holds) is an old registration: not named, not listed at zero, and the calls made under such registrations in the window are ONE line a team, `name` = `Usajili wa zamani / Old registrations`, marked **`old: true`** (it is not a person: a reader that counts officers leaves it out), so the totals do not move. A staff member the registry marks Inactive keeps their calls under their name and is not listed at zero. A leader's row (named by the access code) and a lost phone's row are as they were. **`staffIdRule: true`** is in the answer exactly when officers are listed this way. **`namesNote`** (Swahili / English, text; drawn as text by both pages) says what the old-registrations line is and, when no officer in view has signed in by staff ID yet, that; absent when there is nothing to say. **Three other states:** a registry that holds nobody (or no registry table) leaves the answer exactly what it was (stored names, everybody listed, no `namesNote`, no `staffIdRule`); a book whose `call_users` has no `staff_id` column leaves it exactly what it was AND `namesNote` says so, naming `db/RUN-ME-102-mark-staff-id-sign-ins.sql` (which adds the column and marks the registrations that had already signed in by staff ID); a registry that could not be read in time (and no reading under ten minutes old stands in) keeps the rule from the registrations themselves: one that carries a staff ID is listed under the name its sign-in wrote, every other is an old registration, and a typed name never comes back. With `user` (sort by a person) an officer is found by the report's own line, never by the name a registration carries; a leader still is by her registration. `who` is never in a page's answer (the helper's own-calls view asks for it through an argument only the server can pass). **The search box of the Call Reports screen (`callOfficers`: `{ q, rows: [{ name, phone, team, role }], capped }`) follows the same rule** (one definition, `namesRuleOf` and `namesOfRow` in `call-core.js`): an officer is offered under the name HR holds, once however many registrations carry their staff ID, and is found by that name (the staff whose HR name holds what was typed are looked up by staff ID) or by the number; an old registration is offered by neither its typed name nor its number; a leader, a lost phone and every row of a book where the rule is not on are offered as before. `capped` is true when 25 lines are offered or when either of its two reads was cut at its limit.

### appsTab — loan applications
args: `stage, from, to, month, weekOf` · answer: `pipeline{month, from, to, stages[{stage, count, amount}], total, requested, allTime, undated}`, `list{from, to, rows[…], count, amount, windowed, undated, undatedRows, stages, stage}`, `weekly{weekOf, weekEnd, days[], rows[{team, total, amount, J3…J2, avg}], totals{…}, teams}`

### appsWeekly · loanPipeline
Subsets of the above: `appsWeekly{weekOf, weekEnd, days, rows, totals, teams}`; `loanPipeline{month, from, to, stages, total, requested, allTime, undated}`

### expectedDay · expected — the expected-repayment sheet
args: `weekday` / `type` (`today`, `initial`, `tomorrow`, `yesterday`), `date` · answer: `type, date, rows[{ref, full_name, contact, team, zone, due_summary, initial_inst, payment_expected, todays_payment, todays_status, arrears, balance, guarantor_name, guarantor_contact, collected}]`, `count, totals{expected, collected, uncollected, pct, adjusted, …}`, `byStatus[{status, count}]` — `expectedDay` adds `weekday, requestedDate, fellBack, weekdays, teams`

### defaulters — the defaulter deck
args: `type` (`current`/`initial`), `weekday` · answer: `type, weekday, date, rows[{ref, full_name, contact, team, arrears, status, guarantor_name, guarantor_contact, ds, dc, days_elapsed, disb_date, initial, recovered, …}]`, `count, arrears`

### expectedDefaulters · assignments · followupReport · promises · par · credit · abnormal · received · complaints · restructures · demandNotices · adjustments · perfHistory · recoveryByCredit · expdfReport · notifications
Each answers `rows[…]` plus its own totals; their first-row fields are listed in the generated
appendix below. They are working screens rather than management reports.

**The demand-notice mark (handbook Part 173).** A customer row of `followup`, `expectedDefaulters`, `promises`, `assignments`, `legalFind` and `writeoffList`, and of `expdfLeader` (its `rows` and
each `dayTabs[].rows`), carries **`dn: 1`** when its REF has a row in `demand_notices` (any date, any source, cleared or not) and no `dn` otherwise; the answer carries
**`dnOk: false`** when the set of such REFs could not be had in time (the rows are then unmarked). The phone's lists (`api_callList` for the defaulters, the Exp.Def list and a
collection officer's near-wins; `api_callFind` for a customer who owes) carry the same two fields. No other screen has them.

**The Extra followup mark (handbook Part 179; drawn as a small red + inside a circle like the d's since Part 184's addendum 1; it was a bare red cross in Part 184 and a circled 18 before that).** The same customer rows, on the same screens except the Write-off tab's own list (every row of it is in Extra followup), carry **`x18: 1`** when the customer is in
Extra followup (on the newest current defaulters deck with a chronic date older than the line, or with a checklist; the set is one database function, `db/RUN-ME-096`, kept by the server) and no `x18` otherwise;
the answer carries **`xOk: false`** when that set could not be had in time (the rows are then unmarked). Where the function is not installed nobody is marked and nothing is said on the list. The phone's lists
(`api_callList`, `api_callFind`) carry the same two fields. **`writeoffList`** (the audit's tab) answers **`extraMark`**: `{ on: true, customers }`, or `{ on: false, why: 'missing' | 'failed', file, note }`
(`missing`: db/RUN-ME-096 is not run, the note names the file; `failed`: the function is there and did not answer: look again, not "run the file").

**The guarantor's SMS (handbook Part 284).** A phone customer row (`api_callList`: the defaulters, Exp.Def, Leo, Kesho and a collection officer's near-wins; `api_callFind` for a customer who owes) carries **`bal`**, what is left of the loan, only where its source holds it
(the defaulters and Expected sheets; the follow-up register once `db/RUN-ME-133` is run); a row whose source holds none carries no `bal`. **`comments`** (the portal's card) answers **`reg`**: `{ name, gName, gContact, arrears, balance }` from the customer's follow-up register row,
or `null` when the register names no guarantor; the portal's card reads `reg` to draw the guarantor's SMS button. The message text is written by the page (`public/call.html`, `public/mod/gsms.js`), not by the server.

### writeoffList · writeoffCase · writeoffSave · writeoffFileAdd · writeoffFile · writeoffFileRemove — the Write-off tab (handbook Part 175)
All gated on the tab `writeoff`; the last three of `Save`, `FileAdd`, `FileRemove` write (audited, refused to a view-only code). **`writeoffList`** (no arguments) answers `on` (false, with `note`
naming `db/RUN-ME-094`, where the tables are not there), `today`, `cutoff` (the same day eighteen months ago: a chronic date BEFORE it is "more than 18 months"), `months` (18), `date` (the latest
current deck the list is read from), `reasons[{n, sw, en}]` (the seven, in the owner's order), `rule{direct:[1,2], ticks:3}` (reason 1 or 2, or three reasons in all, put a customer on the direct
list), `limits{files, bytes, comment}`, `canEdit`, and `rows[]` for the viewer's teams, oldest chronic date first: `ref, team, full_name, contact, guarantor_name, guarantor_contact, status, ds,
dc, days_elapsed, arrears, balance, chronic_date, disb_date, expire_date, last_trans_date, zone, branch, months, candidate` (on the deck and over the line), `onFile`, `marked` (has a case),
`reasons[]`, `ticks`, `direct` (the server's one rule), `comment`, `marked_by`, `marked_at`, `updated_by`, `updated_at`, `files` (how many papers), `confirmed`, `confirmed_at`, `confirmed_by`,
`confirmed_arrears`, `confirmed_note`, and `dn` (the demand-notice mark). A case whose customer has left the deck is a row with `onFile: false` and the figures the case kept. **`writeoffCase`**
(`ref`) answers the same header, `row` (that customer as above), `candidate`, `onFile`, `case` (whether a case exists) and `files[{id, name, mime, bytes, uploaded_by, uploaded_at}]`: names and sizes,
never contents. **`writeoffSave`** (`ref, reasons[], comment`) answers like `writeoffCase`. **`writeoffFileAdd`** (`ref, name, mime, data`: a data URL or bare base64 of a JPEG, PNG or PDF of at
most 600 KB; five papers a case) answers `{ref, files[]}`. **`writeoffFile`** (`id`) answers `{id, ref, name, mime, bytes, data}` (the contents, base64): the only answer that carries them.
**`writeoffFileRemove`** (`id`) answers `{ref, removed, files[]}`.

**Confirming (handbook Part 176).** Two more functions, **`writeoffConfirm`** (`ref, note`) and **`writeoffUnconfirm`** (`ref`): gated on the tab `settings` (the admin's own; `requireAdmin`), both in `AUDITED`
(so a view-only code is refused at the one door), both answer like `writeoffCase` with the case as it now stands. A confirmation needs a case on the direct list, a customer on the latest current deck of
the viewer's teams, over the line and owing something; it keeps `confirmed_at`, `confirmed_by`, `confirmed_arrears` (what the customer owed at that moment) and `confirmed_note` (up to 1,000 characters,
text), brings the case's name, team and figures up to the deck's, and locks the ticks and the papers until it is taken back. **New fields:** on every `writeoffList` row and on `writeoffCase`'s `row`:
`paidSince` (what was owed when confirmed less what the latest deck says now, never below nothing; null for a case that is not confirmed or whose customer has left the file) and `leftFile` (confirmed and
no longer on the latest deck: the deck cannot say whether they paid or were taken off, so no figure is made up); on `writeoffCase`: `canConfirm` (the person holds Settings and is not view-only); on
`writeoffList`: `leftOut` = `null` when nothing is confirmed, else `{ on: true, state, date, arrears, customers, teams[{ team, arrears, customers }] }` (what the confirmed customers owe on the NEWEST current deck, `date` being
that deck's own date as the database function says it, for the viewer's teams, asked of the very reader the dashboard asks; `customers` 0 says the newest deck no longer names them) or `{ on: false, why, file: 'db/RUN-ME-095', note }`
where `why` is `'missing'` (the function is not there: `note` names the file) or `'failed'` (it did not answer just now: `note` says to look again; the file is not blamed). **The same `leftOut` comes with `writeoffCase` (for a person who may
confirm and for a confirmed case: the card's line, dialog and toast say "left out" only when `on` is true) and with `writeoffConfirm`'s answer.** The confirm itself is a conditional write (`confirmed_at` empty): a second admin
at the same moment is refused ("Somebody else has just confirmed this write-off"). **On the screens that draw the arrears stock** (`dashboardFull`, the phone's daily summary, `weekly`, `leaderReports`, `officerBoards`) the arrears and the customer counts are already WITHOUT the confirmed
customers (a team-day row of `withAdjDef_` carries `wo_amt` and `wo_n`, what was left out of it; a recovery standing entry of `standingWithAdj` carries `writtenOff` and `writtenOffN`, and its `initial`,
`current` and customer counts are without them **by the same amount on both sides, so `recovered` is exactly what it was**). **Which days' cells a screen asks for is ONE rule (`writeoffWindow_`, adjustments.js):** the current week from a
week before today to today (the newest deck the dashboard draws on a weekday is last week's until the day's current file lands), a finished week from its Monday to its Sunday. **Three screens say what was left out in their answers:** the
dashboard (`cards` and `totals.defaulterLatest` carry `writtenOff: { arrears, customers }`, and a team of `teams[]` carries `defaulterWrittenOff` and `defaulterWrittenOffN`); **`weekly`** (a team's row carries `writtenOff` and `writtenOffN`, `teamTotals` too; the
row's `mondayDebt` and `curDebt` are already without them, both by the week-end deck's cell, so `debtDelta` is what it was); **`leaderReports`** (`totals.writtenOff` and `writtenOffN`; each team's initial and current arrears and customer counts are without them,
by each deck's own date's cell). Each field appears only when something was left out. **A book with nothing confirmed, or without `db/RUN-ME-095`, answers exactly what it answered before: none of these fields appears.** The commission board, the month report, the Expected sheets, the phone's
lists, the bell and the annual deck do not ask for the cells (`adjReceived_(..., { leftOut: false })`).

**Who is told what was left out (handbook Part 177).** The fields above (`writtenOff`, `writtenOffN`, `defaulterWrittenOff`, `defaulterWrittenOffN`, and a team-day row's `wo_amt` and `wo_n`) are in the answers of **`dashboard`, `dashboardFull`, `weekly`, `leaderReports` and `teamProgress` for a person who holds the Write-off tab only** (the admin, a view-only code, a role the tab is ticked for: `holdsWriteoff_`); **for everybody else the door takes them out of a copy of the answer** (`scrubLeftOut_`; the kept answer is shared by everybody on the same teams and is never touched). The figures are the same for everybody: only the words about what was left out go. A test runs every registered function as the admin and fails on a screen that carries one of the keys and is not on the list (`LEFT_OUT_SCREENS`).

### extraCase · extraSave · extraFileAdd · extraFile · extraFileRemove — the Extra followup checklist, for everybody (handbook Part 177)
The staff's side of the same checklist: **not behind a tab** (like `comments` and `addComment`: whoever opens a defaulter card for a customer of their teams, the scope applied at the database); `extraSave`, `extraFileAdd` and `extraFileRemove` write (audited, refused to a view-only code). They run the audit's own cores (`writeoffCase`, `writeoffSave`, ...) and answer **in the staff's shape only** (`staffOf_`). **`extraCase`** (`ref`) and **`extraSave`** (`ref, reasons[], comment`) answer `{ on, note, ref, today, date, candidate, onFile, case, locked, lockedNote, reasons[{ n, sw, en }], limits { files, bytes, comment }, canEdit, files[{ id, name, mime, bytes, uploaded_by, uploaded_at }], row { ref, team, full_name, chronic_date, months, arrears, reasons[], comment, marked_by, marked_at, updated_by, updated_at } }`: **no** `rule`, `cutoff`, `canConfirm`, `leftOut`, and no `direct`, `ticks`, `confirmed*`, `paidSince` or `leftFile` on the row (a test holds the exact keys in every state). `locked` is true for a case the admin has confirmed (`canEdit` is then false and `lockedNote` says to keep following the customer up); `candidate` is true for an old customer (more than eighteen months past chronic) on the latest current deck of the person's teams; `on: false` (the table is not there) carries `note` in words that name no file. **`extraFileAdd`** answers `{ ref, files[] }`, **`extraFile`** (`id`) `{ id, ref, name, mime, bytes, data }`, **`extraFileRemove`** (`id`) `{ ref, removed, files[] }`. **Every refusal is in the staff's words** (`NOTE_STAFF`, `LOCKED_STAFF`, `NOT_LISTED_STAFF`, `STAFF_FAIL`, and the neutral messages of the inputs); an unexpected failure is told as `STAFF_FAIL` and the original goes to the server's log.

### smsExport · smsGaps — the sheet sent to customers by SMS (handbook Parts 197 and 199)
Asked by the Upload page's *Download SMS file* button (`{ audience: 'defaulters' | 'portfolio' }`; any signed-in person, scoped to their teams at the database and again in the answer). **One read of the book for the download and none for a number typed into the gap form**: the answer carries what the page needs to refill the three staff columns itself, **and the page finds those three columns by their names in `headers`, never by counted positions** (Ref No was put after Contact Person on 3 Dec 2026: Arreas is column D now, Balance E, Role F, Staff G, Staff no H).

```
smsExport: audience, count,
           headers ['Contact No','Contact Person','Ref No','Arreas','Balance','Role','Staff','Staff no'],
           rows[[contact (text, as the deck stores it), full_name, ref (text: the customer's REF#, as stored, blanks trimmed; never empty: the sheet is one row a REF),
                 arrears rounded UP to 500 (number), balance rounded UP to 500 (number),
                 Role ('Legal'|'Credit'|'Recovery'|'Collection'|'Early Collection'), Staff (the officer's first name), Staff no (text)]],
           buckets[] (one per row: the index of the row's chain in SMS_BUCKET_CHAINS), teamIx[] (one per row: an index into teamNames),
           teamNames[], staff{ TEAM: { legal, legal_no, credit, credit_no, recovery, recovery_no, collection, collection_no, expected, expected_no } } (only what is on file, only the teams a row is on),
           pmo (PMO_RECOVERY_NO, the last resort),
           summary{ defaulters, noticed, noticedEarly (a notice AND D.S 1-6: given the legal officer), legalFellBack, dsUnread,
                    expectedToday, expectedWeek, noticesOk (false: the demand notices could not be read, so nobody was given the legal officer),
                    appNumbersOk (false: the numbers people signed in with could not be read, so every Staff no is the one typed on Teams & Staff),
                    appStaff (how many people carry a number that came from their sign-in and is not the sheet's),
                    days[{date, today, uploaded, rows}] (portfolio only: Monday to Friday of this week, which sheets are in the file) },
           gaps{ pmoNeeded, pmoNo, teamGaps[{team, role, roleLabel, nameField, phoneField, name}], count }
smsGaps:   audience, pmoNeeded, pmoNo, teamGaps[...], count      (the same gaps on their own; the page does not ask it)
```
**Staff no (handbook Part 325, 26 Dec 2026)** is the number the Teams & Staff screen shows for the desk: the one the named person signed in with at HOPE Calls (`appPhoneBook`, `overlayPhones`: the newest active registration under that name), else the team's own cell. `staff{}` carries the same numbers, so a file saved after a gap is filled keeps them.

**The six chains** (`SMS_BUCKET_CHAINS`; the first desk with a NUMBER on the team answers, else `pmo`): 0 a defaulter with a demand notice at D.S 1-6 `legal, credit` · 1 a defaulter with a notice, the rest `legal, recovery, collection` · 2 a defaulter at D.S 1-6 `credit` · 3 every other defaulter `recovery, collection` · 4 not a defaulter, on today's expected sheet `collection` · 5 on another day's sheet of this week `expected`. "Has a notice" is the circled d's own set; "D.S 1-6" is the paid part of the deck's D.S under six ("3-6" and "3/6" alike), else the paid count worked out from the schedule.

<details><summary>Appendix — generated key list for the working screens</summary>

```
expectedDefaulters: rows[{ref, full_name, contact, team, arrears, balance, ds, dc, status, disb_date, primary, secondary, …}], count, dist{…}, dayNames[], me, iAmLeader, unplaced, todayIndex, teams[], chronic, expired, arrears
assignments:        date, weekday, rows[{ref, full_name, contact, guarantor_contact, team, branch, arrears, status, ds, dc, days_elapsed, phase, …}], count, untouched, untouchedArrears, unassigned, strategy{…}, byRole[{role, customers, arrears, touched}], byLeader[{leader, role, customers, arrears, touched}]
followupReport:     from, to, byStatus[{status, customers, arrears, defaulters, expired, chronic}], byTeam[{team, branch, customers, touched, arrears}], byOfficer[{officer, comments, customers}], statuses[], byOfficerStatus[…], rows[{at, by, team, branch, ref, full_name, fu_status, promise_date, promise_amt, contact, new_no, comment}], officers[], teams[], totals{…}
promises:           rows[{ref, team, full_name, contact, arrears, rejesho, status, ds, fu_status, promise_date, promise_amt, comment_by, …}], count, counts{…}, from, to, cleared, recovered, teams[], promised
par:                date, weekday, bands[{band, customers, arrears}], byBand[{band, customers, arrears, balance, avgLoan, par, share}], byStatus[…], byTeam[{team, branch, customers, arrears, balance, avgLoan, par, share}], totals{…}
credit:             rows[{analyst, teams, teamList, cnt, cntCur, cleared, reduced, stat, bad, recovered, sales, salesCnt, …}], portfolio[…], count, totals{…}, avgOverall, perTarget, teamCount, threshold, baselineDate, usedMondayBaseline, hasInitial, hasCurrent, analystCount, analysts[]
abnormal:           rows[{id, team, customer_name, paid, created_at, source}], count, step, from, to, uploaded, derived, scanned, pmoFilled, keptFrom, prunedNote
received:           from, to, rows[{id, team, amount_paid, paid_at}], count, amount, keptFrom
complaints:         rows[{id, team, complainant, status, details, created_at, branch}], count, from, to, open, resolved, loggedToday, categories[], channels[], statuses[], teams[]
restructures:       rows[{id, ref, team, full_name, arrears, total, installments, inst_amt, status, requested_by, created_at, branch, …}], count, strategy{…}, canApprove, pending, approved, rejected
demandNotices:      rows[{id, ref, team, full_name, notice_date, total_demand, issued_by, created_at, branch, arrears_now, ds (the current deck's D.S, "9/12"; null off the deck), recovered_since, notice_state}], count, demanded, fines, atNotice, recoveredSince, cleared, asOf
adjustments:        rows[…], totals{…}, net, ready, targets[], superseded, deckChecked
perfHistory:        period, rows[…], count, available, note, periods[]
recoveryByCredit:   week{…}, metrics[{weekday, date, creditUser, team, assigned, recovered}]
expdfReport:        weekly, weekday, date, weekOf, dayName, hasBaseline, paired + enteredAfter{customers, arrears} (a day: the day's two decks were one date, and how many customers in default on the current deck the morning deck never named, left out of the day: Part 88; null with no pair), sections[{role, rows, totals, unassigned}], totals{…}, unassignedCleared (always null since Part 87)
notifications:      items[{kind, id, ref, team, who, by, what, at, unseen; promises also due, late, repeat}], unseen, seenAt, nextRepeatAt  (repeat: 0 the first telling, 1+ a three-hourly reminder of today's open promise; nextRepeatAt: the next mark, or null; handbook Part 161)
```
</details>

---

## 4. Practical notes for the integration

- **Ask once a minute at most.** Most report answers are cached on the server for sixty
  seconds per set of teams; asking more often returns the same answer and costs the database.
  The reports are built from uploaded snapshots that change a few times a day, not a live feed.
- **Never during the morning collection round** for anything heavy (`officerBoards`,
  `dashboardFull` for many weeks at once). Uploading and the call app take priority over every
  report in this system, by rule.
- **`weekOf` accepts any date** and snaps to that week's Monday; the answer says what it did
  (`weekRequested` vs `weekOf`, `pastWeek`, `weekFuture`).
- **Officers are named, not keyed.** Recovery and early-collection officers come from the
  teams table's role columns; PMO collection officers from access codes with the PMO role;
  customer-service agents from the call-agents roster. An integration matching people should
  match on the exact name string the report returns.
- **`recDiag`, `pmoDiag`, `deckWarning`, `excluded`** are the system saying what it could not
  do. Read them: an empty board with a `recDiag` saying "no initial deck" is not the same as a
  week in which nobody recovered anything.
- **The stars beside a name (handbook Parts 213 and 216).** The call app's start-up answer (`api_callBoot`) carries `stars` (1 to 5, or null:
  nothing is drawn), `starsPct` and `starsBasis`. `starsBasis: 'avg'` is a field officer: `starsOwn` (the customers talked to today: portfolio
  numbers spoken to for longer than the minimum seconds, a number once a day), `starsAvg` (the average of the officers calling today in every team,
  one decimal) and `starsN` (how many officers that is); `starsPct` is `starsOwn` over that average, whole (100 = exactly the average). The average
  comes from the database function `officers_reach_today` (`db/RUN-ME-103`); until it is installed every one of these is null for an officer.
  `starsBasis: 'week'` is a leader: `starsPct` is last full week's sales, collection and recovery against target, averaged (one decimal), and
  `starsSales`/`starsCollection`/`starsRecovery` are each of those three on its own (one decimal, null where that metric has no stored record for
  the week) -- what the average on the tapped card is made of (handbook Part 216, addendum 2). A lost phone has `starsBasis: null`. The portal's
  sign-in answer (`/api/me?zone=1`) carries `stars` and `starsPct` for a leader, always the week's, but not the three-metric breakdown: the portal
  has no card to show it on. The report (`api_callReport`) carries `starsNote` only when the server already knows that the function is not installed.
