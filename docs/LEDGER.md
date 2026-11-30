# LEDGER.md — every amendment the owner has asked for, and where it stands

> "I never saw the feedback JPG. And that's makes me afraid if you ever leave matters behind for good, I cant be remembering all the amendments needed – one day I may be questioned and answer with confidence yet finding out something am answering was never implemented brother" — the owner, 29 Nov 2026

**What this is.** One row for each order the owner has given since 25 November 2026, newest first, with where it stands in plain words, so that the owner can answer "was that done?" from one page and never has to remember. Orders before 25 November are in `CHAT.md` section 2, each with the pull request that built it; they are copied here when they change. **A chat adds a row the day an order is given and moves its status in the same commit as the change** (`CHAT.md` section 2, 29 Nov); `test/ledger.test.mjs` fails on a row with no valid status, on a DONE row that names no pull request (unless it says it was delivered in the chat) and on a pull request named here that `CHAT.md` section 4 does not know.

**The words of the status:**

| Status | It means |
|---|---|
| DONE | built, tested, merged; live after the deploy. The pull request is named. |
| BUILT-WAITING | built and merged, but a step of the owner's is still needed (SQL to run, a key to place, a check to look at). Said in the row. |
| PARTLY | some of it is built; the row says which part and which is not. |
| NOT STARTED | ordered, nothing built yet. The row says when it is next. |
| ASKED | waiting for the owner's answer before anything can be built. The question is in the row. |
| SUPERSEDED | replaced by a later order of the owner's; the row names it. |
| DROPPED | the owner took the order back. |

| # | Date | The order (the owner's words, short) | Status | Where |
|---|---|---|---|---|
| A043 | 29 Nov 2026 | "Please continue" with the pasted tables of the fraud blocks S1 to S6 (three cut by the paste): continue the Dar Center fraud report | NOT STARTED: alongside the portal items; the cut tables are asked of the owner as CSV exports | the report stays in the chat (26 Nov order) |
| A042 | 29 Nov 2026 | Write-off: a nav of defaulters whose chronic date is over 18 months old, reasons 1 to 7 ticked on the customer's card with comments and attachments, 1 or 2 or three ticks go to the direct write-off list, written-off arrears leave the team's total, their later payment goes to the Iliyonasia register | PARTLY: parts 1 and 2 are built and merged: the tab, the card's section, the direct list report and the analysis (part 1), and the ADMIN's confirmation, after which the confirmed customers' arrears leave the team's totals on every working day, through the dashboard, the phone's T.DEF, the team rows, the weekly report's debt columns, the leader reports' arrears and the officer boards: 100m of 40 customers with 3 owing 2m reads 98m over 37, recovery does not move (part 2). **Part 3, read literally ("automatically register it to iliyonasia"), is NOT done: no row is written to the Iliyonasia register, because a payment registered and seen on the next deck counts twice; the payment is the team's recovery by the decks' own difference, and the Iliyonasia tab does not list it. ASKED of the owner: should the Iliyonasia tab ALSO list a confirmed customer's later payment?** Waiting on the owner: `db/RUN-ME-094` and then `db/RUN-ME-095` (its SECOND form, which replaces the first in place), both pasted in the chat; until they are run the tab says so and nothing leaves a total. Said plainly: retroactive on purpose; a confirmed customer who leaves the file without paying reads CLEARED like any customer who leaves a deck; the customer lists still show a confirmed customer; three corners kept (Part 176 addendum 1) | #843, Part 175; #844, Part 176; #845, Part 176 addendum 1 |
| A041 | 29 Nov 2026 | Claudian-PMO helps with loan work (a reminder SMS, how to approach a customer), answers who-is-who for staff, says results follow the uploaded files, sends access-code questions to the PMO Data person or the Admin, is never cut off mid-sentence; statistics stay limited to what the person holds | BUILT-WAITING: built and merged; the owner types the first names of PMO Data and of the Admin in the new Settings card (until then the answer says "PMO Data or the Admin"); nothing was run against the real provider yet | #842, Part 174 |
| A040 | 29 Nov 2026 | A small circled d on every defaulter REF that has a demand notice, on the lists and the customer cards | DONE: a small red circle with a d on the phone's Def and Exp.Def lists, a collection officer's near-wins and a search result that owes (first on the name line, and beside the REF on the sheet), and in the portal on the Defaulters Followup, Expected Defaulters, Promise to Pay, Defaulter Assignment, a leader's Exp.Def card and the Legal pick list; one cached read of the REFs for the whole process, never one for each handset or list | #841, Part 173 |
| A039 | 29 Nov 2026 | Abnormal Payments: two calendars, From and To, yesterday to today by default, instead of the day buttons | DONE | #839, Part 171 |
| A038 | 29 Nov 2026 | Defaulters Followup: choose team(s) | DONE | #839, Part 171 |
| A037 | 29 Nov 2026 | This ledger: every amendment with its status, so none is left behind unseen | DONE | #839, this file |
| A036 | 29 Nov 2026 | A single 1080x1080 JPG poster for the owner's academic service (the two WhatsApp ads: field report, research proposal and report) | DONE: delivered in the chat on 29 Nov (a single JPG made from the two ad texts) | the chat |
| A035 | 29 Nov 2026 | Deductions: a Team column on the earners' table between Role.Zone and Unique cases | DONE | #839, Part 171 |
| A034 | 29 Nov 2026 | Deductions form: staff names searchable from the HR registry | DONE | #839, Part 171 |
| A033 | 29 Nov 2026 | Presentation HOPE Calls slide: Calls = portfolio numbers (customer, guarantor, Ana namba nyingine) spoken to for 5 seconds or more, once each; Portfolio talk and Dials on those three kinds only; ranked by Calls | BUILT-WAITING: the owner runs `db/RUN-ME-092` (until then the slide's Calls, Dials and Reached % are blank and it names the file) and may run `db/RUN-ME-093` (read-only: which staff number a portfolio call went to, the answer to "PMO called a manager") | #840, Part 172 |
| A032 | 26 Nov 2026 | A fraud detection report of the 170 Dar Center defaulted loans (PDF and Excel, here and not in the system) | DONE | delivered in the chat with its SQL; continued by A043 |
| A031 | 26 Nov 2026 | Claudian-PMO answers with the numbers, not by pointing to a screen, limited to the screens and teams the person holds | PARTLY: this week and today, the dashboard's cards, the month, a phone officer's own calls are built; the weekly report per team, abnormal payments, advances and leave, PMO deductions, commission, a phone leader's dashboard and a Legal-tab-only person's figures are NOT STARTED, in the order the owner names | #831, #834, #837 |
| A030 | 26 Nov 2026 | A person finds their Claudian-PMO conversation again whenever they open the bubble | DONE | #832, #833, #838 |
| A029 | 26 Nov 2026 | The answer to "I called a customer but Amepigiwa leo did not appear" always ends with: close the app and open it again so it asks for its permissions, or install it again from the release link | DONE | #830 |
| A028 | 26 Nov 2026 | A temporary Test the AI button on the Claudian-PMO card of Settings | DONE (the owner pressed it: green) | #828 |
| A027 | 26 Nov 2026 | The helper's key does not work yet; the owner replaces the key themselves once it is confirmed working | BUILT-WAITING: the helper answers (the Test button is green); replacing the key is the owner's | #827, #828 |
| A026 | 25 Nov 2026 | DAY slide: the Performance tile says it is the week's; the week's recovery goes with the week's uncollected and today's has a tile of its own | DONE | #825 |
| A025 | 25 Nov 2026 | The HOPE Calls slide (Busiest and Least active) ranked by portfolio talk time, not by calls | SUPERSEDED by A033 (ranked by Calls again, on the new definitions) | #824 |
| A024 | 25 Nov 2026 | The Presentation's Abnormal card shows the week's deduction case counts, per team on a slide of its own | DONE | #823 |
| A023 | 25 Nov 2026 | DAY slide: Recovered today and this week in one tile, today's collection under Uncollected, early and week collection on one tile, the phone's part on the Legal tile | DONE | #822 |
| A022 | 25 Nov 2026 | PMO Collection and Early collection slides: C1 and TC count columns and CC% | DONE | #821 |
| A021 | 25 Nov 2026 | DAY slide: Cleared today under Defaulters, Collection % under Uncollected today, two more widgets | DONE | #819 |
| A020 | 25 Nov 2026 | DAY slide: sales % and recovery % printed under their amounts, two more widgets | DONE | #818 |
| A019 | 25 Nov 2026 | DAY slide: the seventh tile is the week's recovery, not the morning's arrears | DONE | #817 |
| A018 | 25 Nov 2026 | DAY slide: twelve tiles, four across and three down | DONE | #816 |
| A017 | 25 Nov 2026 | One press of Save is one deduction case, and the sixteen repeats already in the book are removed | DONE (the owner ran RUN-ME-091: 16 repeats removed) | #816 |
| A016 | 25 Nov 2026 | A deduction case names as many customers as it needs | DONE | #816 |
| A015 | 25 Nov 2026 | Abnormal Payments opens on the whole fortnight, the latest day an option | SUPERSEDED by A039 (two calendars) | #816 |
| A014 | 25 Nov 2026 | Claudian-PMO bubble: the head alone, and the typing box for everybody | DONE | #814, #820 |
| A013 | 25 Nov 2026 | The bell repeats a promise due today every three hours while nobody has acted on it | DONE | #812 |
| A012 | 25 Nov 2026 | Hope Ai tab: export a report for a chat, then clear the history | DONE | #813 |
| A011 | 25 Nov 2026 | Claudian-PMO reads the reports for a typed question such as "team gani leo hawapigi simu kabisa" | DONE | #811, #829 |
| A010 | 25 Nov 2026 | Claudian-PMO knows how HOPE really works (knowledge cards) | DONE | #810, #815 |
| A009 | 25 Nov 2026 | The company's targets for each team (sales, early collection, collection, recovery, portfolio calls) quoted by Claudian-PMO | DONE | #808 |
| A008 | 25 Nov 2026 | The letters of HOPE Ai on the icon follow the round face | DONE | #806 |
| A007 | 25 Nov 2026 | Claudian-PMO answers once, short, and stops: no closing offer, no question back | DONE | #805, #806 |
| A006 | 25 Nov 2026 | Claudian-PMO: a draggable bubble in the portal and HOPE Calls, a switch in Settings (off means ready questions only), the lowest model, read-only, by role, a Hope Ai tab for the owner | DONE | #805, #806, #809 |
| A005 | 25 Nov 2026 | The earners' table: a ROLE.ZONE column (first written Role.Branch, corrected to zone) | DONE | #804, #807 |
| A004 | 25 Nov 2026 | A HOPE Ai icon in the portal's blues | DONE | #803, #806 |
| A003 | 25 Nov 2026 | The language audit's English-only sheet carries a suggested Swahili for every row | DONE | #803 |
| A002 | 25 Nov 2026 | Make the En / Sw switch work perfectly, after the owner's own Swahili words come back | ASKED: the owner fills the yellow columns of the workbook and sends it back; nothing is changed before that | #802 |
| A001 | 25 Nov 2026 | An Excel of the whole system vocabulary in three sheets (English only, Swahili with English, Swahili only) for a language audit | DONE | #802 |
