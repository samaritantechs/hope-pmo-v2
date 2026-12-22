# JOURNEY.md — where the "revolution" stands

> "Bullet list of accomplishment after every task done in the revolution system amendments so that am always aware where the journey is" — the owner, 20 December 2026

**What this is.** The owner's standing order of 12 December 2026 (twenty-nine tasks, CHAT.md section 2, the row that begins "We're implementing everything but start with the login model") and the eleven matters of 19 December, as one list with where each stands. **After every task of it a chat finishes, it gives the owner this list as bullets in its report, with the task it just finished at the top, and updates this file in the same commit.** `test/journey.test.mjs` fails when a row has no valid status, when a DONE row names no pull request, or when a pull request named here has no entry in CHAT.md section 4.

The words of the status are the ledger's (`docs/LEDGER.md`): DONE, PARTLY, NOT STARTED, ASKED, SUPERSEDED.

**As of 22 December 2026, after #980.**

## In plain words

The owner's order of 21 December: a list of where the work stands says what each thing IS, never a task number, a matter letter, a ledger id or a pull request. This section is that list; the tables below are the chats' record, and `test/journey.test.mjs` fails when this section holds a number or a letter in place of words.

**Done and live**

- A "User management" tab holds the access codes, the roles and the field officer accounts that crowded Settings; a role given only that tab can open it.
- Five-star ratings stand beside a leader's name (last full week against target) and a field officer's name (customers talked to today against the average officer).
- Imprest requests have a purpose (training, boosting, follow-up) and a scope (a zone, a team or one staff); a follow-up request keeps a customer list that is frozen when it is filed and never shrinks.
- Retiring an imprest asks for the officer's own assessment and the customer's feedback, and an admin "Imprest check" tab reviews the retirements.
- The camera for follow-up pictures (customer and guarantor) opens only on a customer card reached from the person's own follow-up imprest while the trip is open.
- Field officers sign in with the team code, their staff ID and phone; the call reports list only officers who signed in that way, under the name HR holds.
- Training and Feedback is a tab of the system and no longer a tab of the calling screen of HOPE Calls, and leaders have a feedback register.
- Weekly accommodation has a leader's own tab, a Finance report and one benchmark for each role.
- A Hope Admin tab lists each new leader's onboarding state, with two Mondays' grace before it blocks the weekly Accommodation.
- Funds and Finance are one menu tab each: Funds holds the advance request, the imprest request and accommodation; Finance holds the summary page (the month's advances and imprest and the week's accommodation), the approvals, the reports and the imprest check; a person sees only the services their role holds, as buttons at the top of the tab.
- The phone's report screen (Ripoti) has thin widgets and counts customers talked to; the top fifty field officers of the week are ranked by how many customers they reached.
- A complaint filed with a customer's reference or docket shows on that customer's card.
- The Weekly Report reaches Leader Reports (today and the month) from its own week bar, colours teams against the viewer's own average, has a table for credit analysts by week of the month and lists PMO collection officers; its week bar has no date picker.
- The Weekly Report ends with a board for each leader role on that role's own measures: GMOs are ranked on sales against their target, managers on collection, credit analysts on sales and the Count 1 to 6 progress with an overall figure, bike officers on recovery and OPMs on the average of sales, collection and recovery; each board is best first, the teams with nobody named come last, a name below the board's total turns red, the totals are worked out from the sums, the screen says so when the boards cannot load, and the helper can explain them.
- The Audit log can be browsed by role first, then by the people in that role.
- HR staff data: the date column reads Start date and the S/N column never wraps; Add staff fills the zone from the team; the zone lists name the GMO; saving a GMO's access code writes their teams' zone into their HR record.
- A NIDA number belongs to one staff card: adding the same number offers to merge into that card, editing a card onto another's number is refused, and a number that is already on several cards is refused with every card named.
- Sorting a table of leaders keeps each leader's subtotal under their own teams.
- Photos the system receives are made small before they are kept.
- The helper (Claudian-PMO) explains the leader staff-ID link: what the Dashboard card where a team leader types their own staff ID is for, what the optional staff-ID box at the leader sign-in of HOPE Calls is for, what typing the ID changes (the portal shows the name as HR spells it) and what it does not (the access code still signs in), and what to do when an ID is not on HR's list, is inactive or is already linked to another person.
- The owner ran the list of who holds which Funds and Finance service, and it was read: nothing had to be moved into the new tabs, and nobody holds a Funds or Finance service by a private tick alone (Accommodation, the Finance summary, the imprest check and the reports belong to Management and the admin, the Advance approval desk to eight roles).
- The owner ran the list of which database files are already run, and it was read: ten are in the book, one can only be told by its rows, and two were still to run, which the owner then ran the same day (next bullet).
- The two small database files that were still to run were run on 21 December: the table that marks a weekly accommodation payout as paid and the table that keeps a leader's appointment letter and training confirmation are in the book, so Finance can mark a payout paid in the Accommodation report and the Hope Admin tab can keep a leader's letter and training confirmation; a leader who took up a team on or after 14 December and has neither kept by the second Monday after the start now reads as not meeting the Accommodation benchmark.

**Begun, not finished**

- The promotion recommendations are built: on the Hope Admin tab the admin picks one person from HR's list, ticks the roles to ask and may name the role proposed; every holder of a chosen role finds an item on the portal's bell and gives one rating on a scale of five (two to ten, set in Settings) and a comment, and the admin reads the average, the lowest and the highest, each role's average and every comment with who gave it, then closes the case as recommended, not yet, no or withdrawn. It promotes nobody and changes no role, pay or points: a person is promoted by changing the role on their access code, as before, and no bar to pass is set. It waits for the owner to run one small database file (until then the card says so) and to tick Hope Admin for whoever may open and close cases; nobody is told outside the bell, so a role that works only in HOPE Calls is not asked.
- The Performance watch is built, a card on the Hope Admin tab: press its button and it lists every GMO, OPM, manager and field officer for the last four finished weeks (two to eight, set in Settings), the ones with the fewest points first, by the very points the Points report gives; each week shows as a number, or a dash where it could not be measured, and a tap on a row shows the weeks one by one. It flags a person only when a bar the owner types in Settings for their role is missed in every measured week, and at least two weeks were measured: a leader reads Warning, a field officer reads Recommended for termination, and with no bar typed nobody is flagged. It only recommends: nobody is told, warned, switched off or paid differently by it. Nothing is to be run; it waits for the owner to type the bars, and the owner is asked once whether that reading of consistency is what was meant.
- The Recommendations tab is built: whoever holds it picks one person from HR's list, a team or a zone, ticks the weaknesses seen from a list of boxes and writes a one-line comment; a Training needs card above the list counts, for each weakness, the different people, teams and zones named in the last ninety days, and the Points report shows a count of the weaknesses logged beside each person, as information only: a logged weakness takes no points off and changes no pay, and the owner is asked once whether it should. It waits for the owner to run one small database file (until then the tab says so) and to tick the new tab for the roles that are to log; the list of boxes can be changed in Settings; the helper already knows it.
- The imprest record is built: a person's last five scored imprest trips make an average that the requester sees above the request form with a note that funding may be reduced if it is low, and that the approver sees beside the request as advice only; a trip is scored from five optional self-assessment boxes on the retirement form and from the admin's check, and a part nobody measured is never counted as a nought; nothing is approved, reduced or refused by the system, and a retirement is never held for the boxes. It waits for the owner to run one small database file (the boxes cannot be kept until then; the average works from the admin's check alone); one number in Settings, blank until the owner types it, makes the approver also read "consider approving less". Not built, and asked of the owner: the weekly ticks, the customers' performance after a trip, and the average feeding the Points report.
- The HR shift and inactivation workflow is built: a leader opens the new Staff changes tab, taps one of their staff and asks that they be moved to another team or switched off (a manager within their own teams; a GMO across the zone, and out of it); every request waits at the top of the Hope Admin tab for the admin's yes or no, and only a yes changes the HR register. The owner ran its small database file on 21 December; it waits for the owner to tick the new tab for the roles that may ask and to name any other roles in Settings; the helper already knows both screens.
- The Points report, a Finance tab: for one week it shows what each person earned from daily tasks, portfolio calls, follow-up customers and a leader's weekly performance, the level and bonus that a ladder the owner types would give, a blacklist and a pilot card, and Finance can mark a person paid. Its two small tables are in the book and each finished week's calls are kept every night; it waits for the owner to type the bonus for each level: until a ladder is saved nobody is given a level and nothing is paid.
- One NIDA on one card: the staff upload and the SQL staff scripts do not look at the NIDA yet, and the four numbers the register already holds twice wait for each person's real NIDA, which the owner supplies.
- Leaders signing in by staff ID: most GMOs are linked to their HR record, managers are not, and the name on a leader's access code is not yet brought into line with HR.
- Training and Feedback is built and its review is fixed (the switch no longer asks an officer to sign in again, the form cannot send an old note, a fault is told as a fault); it is not yet switched on for field officers: it waits for the owner's one tick of that tab for their role.
- The Advance request page recognises a field officer's registered phone and a leader whose access code is linked to their HR record, and shows their details and their own past requests at the top; managers still pick their name until their codes are linked.
- The Weekly Report's boards for each role are live on the measures the system already gives each role; they wait for the owner to look at them and say whether those are the criteria and columns meant on 12 December, because that paragraph could not be read again word for word (the measures are one table, changed at once when the owner says them).
- The progress-check SQL now says, for each of the sixteen migration files since the first of these that change the book, whether it is run, not run or only partly run, and what is missing; it changes nothing and prints no name or code, and the owner ran its fourteen-row form on 21 December, after the staff-change file, and every file read as run (the one that can only be told by its rows aside); it waits for the owner to run it once more, after the imprest-record and recommendations files, and bring the answer back (a file written after it is added to it at once, and a test fails until it is).
- The WhatsApp announcement of everything that is live.

**Next, in this order**

- The rest of the ordered list, with the drivers and fleet last.

**Ordered, not started**

- A Bundle Report for data usage, with data requests on the Advance request.
- Who sees whose Ripoti, set by role in Settings.
- Points for a leader's verified defaulter visit.
- The drivers and fleet window with the car-icon switch.

## The twenty-eight tasks of the standing order of 12 December

The owner's own order of work was: the system's own matters first, the drivers and fleet last. Task 18 does not exist in the owner's list.

| # | Task | Status | Where |
|---|---|---|---|
| 1 | A USER MANAGEMENT tab: Roles & access, Access codes and Field officer accounts move off Settings | DONE | #903 (Part 212), #960 (Part 251) |
| 2 | Gamification: five-star ratings | DONE | #904, #909, #911, #913 (Parts 213, 216) |
| 2b | Gamification: medal tiers, points and the weekly bonus per tier | PARTLY: built as the Points report, a Finance tab (A131); `db/RUN-ME-123` and `db/RUN-ME-124` were run on 21 Dec; it waits for the owner to type the bonus for each level into the ladder: until then nobody is given a level and nothing is paid | #970 (Part 258) |
| 3 | Imprest overhaul: purpose, never-shrinking follow-up customer list, scope by zone, team or staff | DONE: `db/RUN-ME-107` was run on 20 Dec | #919 (Part 222) |
| 4 | Field officers sign in with team code, staff ID and phone, no password | DONE | #902, #906, #907, #908 (Parts 210, 211, 214, 215) |
| 5 | Training and Feedback tab for field officers, and the FO Feedbacks tab | PARTLY: built, and its "Mafunzo" tab has left the calling screen (A120); `db/RUN-ME-110` was run (21 Dec); its review is fixed (A133); it waits for the owner's tick of Training for the role FIELD OFFICER on Roles & access | #923, #964, #968 (Parts 227, 254, 257) |
| 6 | Follow-up photos of a customer and a guarantor, with comments | DONE: moved on 20 Dec to the customer card opened from a follow-up imprest | #918, #951 (Parts 221, 243) |
| 7 | Imprest retirement gated on feedback, then the Imprest check tab | DONE (the retirement form lacked its two boxes until 19 Dec) | #927, #946 (Parts 230, 241) |
| 8 | Weekly Accommodation tab and the Accommodation report | DONE: built and merged; `db/RUN-ME-104` (the table that marks a payout) was run by the owner on 21 Dec (its own check row read true), so the report can mark a payout paid | #914 (Part 218) |
| 9 | Drivers and fleet: the car-icon switch and the driver window | NOT STARTED: last, by the owner's order; the legacy app's source is filed as reference | #905 |
| 10 | Leadership onboarding: the Hope Admin tab, letter and training, two-Monday grace | DONE: built and merged; `db/RUN-ME-105` (the table that keeps a letter and a training confirmation) was run by the owner on 21 Dec (its own check row read true), so the tab can keep both | #915 (Part 219) |
| 11 | Funds and Finance: ONE Funds tab holding advances, imprest and accommodation, and a Finance summary | DONE: the Finance summary (#916) and, after the owner's correction of 21 Dec (A130), Funds and Finance as ONE menu tab each with the services as buttons at the top (#966) are done; the read-only list of who holds which service (A134, #971) was run by the owner on 21 Dec and read: nothing had to be moved into the new tabs | #916 (Part 220); #966 (Part 256); #971 (Part 259) |
| 12 | Interfaces beautiful, not mechanical (a standing principle); the stars' place; the HOPE Loan dot gone | DONE | #904, #909 (Parts 213, 216) |
| 13 | Weekly Report overhaul: week bar, Leader Reports folded in, red cells, PMO collection and the credit analyst's monthly table, the leaders' monthly view | PARTLY: the by-role boards are built (A113) on the measures the system already gives each role and wait for the owner's look, because the 12 Dec paragraph could not be read again word for word; the early collection and PMO recovery officers' boards keep the plain columns | #929, #931, #932, #933, #934, #935, #936, #972 (Parts 231 to 236, 260) |
| 14 | Ripoti redesign: two columns, three thin rows | DONE | #909 (Part 216) |
| 15 | HR shift and inactivation workflow, per role, approved at Hope Admin | PARTLY: built; db/RUN-ME-126 was run on 21 Dec (its own check row read true), so a request can be kept; it waits for the owner to tick the new tab for the roles that may ask; every request waits for Hope Admin's yes | #975 (Part 263) |
| 16 | Imprest performance tied to points | PARTLY: the imprest record is built (A137): five optional self-assessment boxes on the retirement form and the average of a person's last five scored trips, shown to the requester and, as advice only, to the approver; it waits for the owner to run db/RUN-ME-127 (until then the average is the admin's check alone); not built, asked of the owner: the weekly ticks, customer-performance factoring and the feed into the Points report | #976 (Part 264) |
| 17 | A Recommendations tab | PARTLY: the tab is built (A138): whoever holds it picks a person, a team or a zone, ticks weaknesses and writes a comment; a Training needs card counts them over ninety days and the Points report shows a count beside each person, as information only; it waits for the owner to run db/RUN-ME-128 and tick the tab for the roles that are to log; not built, asked of the owner: whether a logged weakness takes points off, and how many | #978 (Part 265) |
| 19 | Warnings about under-performing managers, GMOs and OPMs, at Hope Admin | PARTLY: built as the Performance watch (A139), a card at Hope Admin: GMOs, OPMs, managers and field officers by their points over the last finished weeks, flagged only when under a bar the owner types in Settings in every measured week (a leader reads Warning); nothing is sent, switched off or paid; it waits for the owner to type the bars (none is typed, so nobody is flagged yet); asked of the owner: the bars and whether that reading of consistency fits; not built: a recorded or sent warning | #979 (Part 266) |
| 20 | Top-50 field-officer weekly leaderboard | DONE | #926 (Part 229) |
| 21 | Promotion-recommendation workflow | PARTLY: built (A140): the admin puts one person forward at Hope Admin and ticks the roles to ask, every holder of a chosen role finds an item on the bell and gives a rating and a comment, and the admin reads the average and closes the case; it promotes nobody and sets no bar; it waits for the owner to run db/RUN-ME-129 and tick Hope Admin for whoever may open and close cases; asked of the owner: whether the readings fit; not built: anything sent outside the bell, a reminder, an automatic closing | #980 (Part 267) |
| 22 | Bundle Report: data usage, MB requests on the Advance request | NOT STARTED: ordered, nothing built yet | CHAT.md section 2 |
| 23 | Who sees whose Ripoti, by role, set in Settings | NOT STARTED: ordered, nothing built yet | CHAT.md section 2 |
| 24 | Photo-verification points for a leader's defaulter visit | NOT STARTED: ordered, nothing built yet | CHAT.md section 2 |
| 25 | Analysis SQL, so the owner can check progress | DONE: `db/RUN-ME-109` says, for each of the files since 104 that change the book, whether it is run, partly run or not run, and what is missing; the owner ran it on 21 Dec and the answer was read (ten applied, 119 cannot be told by looking, 104 and 105 not run); run again after 104, 105 and 126 it read thirteen applied and 119 cannot be told | #922, #973 (Parts 226, 261) |
| 26 | Every image the system receives is compressed to a low size | DONE as a standing rule: the camera code compresses before it sends | CHAT.md section 2 |
| 27 | The WhatsApp announcement of what is live, in English and Swahili | PARTLY: two texts were given on 13 Dec; one for the whole journey is owed once a meaningful chunk is live | CHAT.md section 2 |
| 28 | A complaint with a customer's REF or docket is on that customer's card | DONE | #912 (Part 217) |
| 29 | Field officers' points feed a "recommended for termination" list at Hope Admin | PARTLY: built as the same card (A139): a field officer under the bar in every measured week, at least two, reads "Recommended: termination"; it only recommends (nobody is told, switched off or paid by it); it waits for the owner to type the bars; not built: a recorded or sent recommendation | #979 (Part 266) |

## The eleven matters of 19 December

| Matter | Task | Status | Where |
|---|---|---|---|
| (a) | The camera only on a customer card opened from a follow-up imprest | DONE | #951 (Part 243) |
| (b) | The Audit log by role first, then the users of that role | DONE | #954 (Part 245) |
| (c) | The Weekly Report's by-role boards: each role's own criteria and columns | PARTLY (A113): built on the measures the system already gives each role; it waits for the owner's look, because the 12 Dec paragraph could not be read again word for word | #972 (Part 260) |
| (d) | A sort on a by-role table never moves a subtotal or the grand total into the data rows | DONE | #957 (Part 248) |
| (e) | HR staff data: "Start date" and the S/N column that no longer makes rows tall | DONE | #955 (Part 246) |
| (f) | Add staff: a chosen team fills the zone; team OR zone is enough | DONE | #958 (Part 249) |
| (g) | HR staff data: the zone list says the GMO ("NORTH - [GMO name, left out here]"); the exported table keeps the plain zone | DONE | #956 (Part 247) |
| (h) | Naming a GMO on an access code writes those teams' zone into the staff registry | DONE | #959 (Part 250) |
| (i) | A NIDA already on file offers a merge into the existing staff card; one NIDA is never on two cards | PARTLY: built on the HR staff screen (adding offers the merge, editing onto another's NIDA is refused, and a NIDA on several cards is refused with every card named); the staff upload and the SQL staff scripts are not covered, and the four NIDAs the book holds twice (`db/RUN-ME-122`, run on 21 Dec) wait for each person's real NIDA, which the owner supplies (A119) | #962, #963 (Parts 252, 253) |
| (j) | HOPE Calls "Mafunzo" is called Training and leaves the calling screen | PARTLY (A120): built; `db/RUN-ME-110` was run (21 Dec); its review is fixed (A133); waits for the owner's tick of Training for the role FIELD OFFICER on Roles & access (no SQL) | #964, #968 (Parts 254, 257) |
| (k) | The Advance request page shows the person's own data and own past advances | PARTLY (A121): a field officer's registered phone and a leader's linked access code are recognised (details, the account's last four digits, own past requests, no name to pick); managers' codes are mostly not linked yet, so they still pick | #965 (Part 255) |
