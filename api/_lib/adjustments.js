/** THE ILIYONASIA REGISTER, AND THE ONE PLACE IT MEETS A COLLECTION FIGURE.
 *
 *  It lives in its own file because it is read from three sides now -- the portal's reports,
 *  the shared dashboard that the phone's summary strip is also built from, and the boards --
 *  and the alternative was portal-core importing dashboard-core importing portal-core.
 *
 *  "One definition of a rule, in one place" (CLAUDE.md). Two implementations of "does this
 *  figure include the register" is exactly what produced two different Col % for one week.
 */
import { fetchAll } from './supabase.js';
import { teamAllowed } from './auth.js';
import { num } from './recovery.js';
import { todayKey, addDaysKey, weekMondayKey } from './time.js';
import { onAnswersChanged } from './answer-cache.js';
import { noteReadFailed, tableNotThere } from './read-failures.js';

const K = v => String(v == null ? '' : v).trim().toUpperCase();

/* =====================================================================================
   ILIYONASIA COUNTS. A REGISTER NOTHING READS BACK IS A NOTEBOOK.
   =====================================================================================
     "received amounts in all team reports and leader reports must include registered
      iliyonasia"

   Iliyonasia records a payment that was made and verified and did not reach the deck -- with
   who, when and why attached -- so the correction lives in the system instead of in somebody's
   Excel. It has been recording them and NOTHING has been reading them: every report went on
   showing the figure the deck got wrong, which is the exact situation the register was built
   to end. Writing a correction down and then not applying it is worse than not having the
   register, because it looks like the fix has been made.

   AND THEN IT WAS APPLIED IN TWO PLACES, WHICH IS ITS OWN FAULT.

     "my guys who posts reports says the col% of excels and our system differ so he is worried
      we are not including iliyonasia in collected"
     "he just uploaded and confirmed that by using the expected tab"
     "not just there: that was evidence so EVERYWHERE the amount should add as stated during
      manual input"

   The weekly report and the leader reports applied it, each in a loop of their own; the
   Expected tab, the dashboard, the Orodha, the month ledger, the month report, the officer
   boards, the commission boards and the phone's bar did not. So one week had two Col %
   depending on which screen asked, and neither matched the Excel somebody keeps by hand.

   THE AMOUNT ADDS, AS TYPED, WHEREVER A COLLECTION FIGURE IS SHOWN. The one exception is a
   screen that is deliberately showing the DECK -- the Expected tab lists it customer by
   customer -- and even there the total includes the register and the deck's own figure is
   returned beside it, never the other way round.

   withAdj_ below is now the only function that folds a correction into a collection figure.
   Every screen calls it, and none of them re-implements it.

   ALL FOUR BOOKS ARE APPLIED NOW, and one rule decides every one of them: an Iliyonasia is
   money RECEIVED, so it comes off whichever book it was filed against.

     expected-current   the day's collection sheet    -> COLLECTED up   (uncollected down)
     expected-initial   the early-collection sheet    -> COLLECTED up   (uncollected down)
     defaulter-current  the evening arrears deck      -> arrears down   -> RECOVERY UP
     defaulter-initial  the morning arrears deck      -> arrears down   -> RECOVERY DOWN

   The arrears pair looks contradictory until you write recovery out: it is initial MINUS
   current, per day. Take money off the current deck and the gap widens; take it off the
   initial deck and the day started from a lower figure, so the gap narrows. Same rule, one
   subtraction, opposite directions -- which is exactly why these two sat unapplied until
   somebody who runs the book said which was which. See ADJ_ARREARS_TARGETS below for the
   worked example.

   IT IS NEVER SILENT. Each corrected row carries `adjusted` beside its collected figure and
   the totals carry the sum, so a figure that includes a correction can always be taken apart.
   An adjustment that quietly moves a total is indistinguishable from a bug -- which is not a
   theory: the weekly report has sent `adjusted` since the day the register was first applied
   and the screen dropped it on the floor, so the figure moved and nothing said why. That is
   what sent somebody to go and check their Excel.

   ONLY ADJUSTMENTS WITH A TEAM count towards a team report -- an adjustment with no team
   cannot be attributed to one, and inventing an attribution would make the rows stop adding up
   to the total. They are returned separately as `unattributed` so the screen can say so.

   A TINY READ, AND WHERE IT IS NOW PAID FOR. This is a hand-typed register: tens of rows, not
   thousands, always bounded to the caller's own date range, always issued inside a Promise.all
   that was already there so it adds no wall time, and null where the table has not been built
   -- in which case every figure in the system is exactly what it is today.

   RULE 1 SAYS COUNT IT ON THE CALL PATH, so it is counted. The phone's daily-summary strip
   reads it TWICE -- once inside buildDashboard for today's Col, once for the week's Col beside
   it -- because that bar shows two collection figures and a bar that contradicts itself in
   front of three hundred officers is worse than the fault being fixed. Both sit behind
   summaryCache and cachedAnswer, so it is per scope per refresh, not per handset, and the
   budget for that whole path is in test/speed.test.mjs and went up by two in the same commit.

   IT IS STILL NEVER READ DURING AN UPLOAD. Nothing in api/upload.js touches this file. */
export const ADJ_RECEIVED_TARGETS = ['expected-current', 'expected-initial'];
/* THE ARREARS BOOKS, AND WHICH WAY EACH ONE MOVES RECOVERY.
   =====================================================================================
     "we have defaulter initial to mark the state of day, and current to mark the
      progress/end of the day so initial minus current = recovered amount. Per Day."
     "if an amount is registered wether positive or negative to initial or current even if by
      team or by customer ref no then it should apply in that inital deck or any current
      available"

   ONE RULE, AND BOTH DIRECTIONS FALL OUT OF IT: THE AMOUNT IS ADDED TO THE DECK IT NAMES, with
   the sign that was typed. Nothing is read into it -- not "this is money received", not "this
   is a debt" -- because the person filing the row already knows which it is and has said so
   with a plus or a minus:

     "the system should not decide what i need, but what i input is the decision"
     "if i input positive add it, if negative subtract it from that customer's stored amount"

   Recovery is initial minus current, so the two books then pull opposite ways on their own:

     defaulter-current   the evening deck. Take 50,000 OFF it and the gap widens ->
                         RECOVERY GOES UP.

       initial 1,000,000   current 850,000 -> recovered 150,000
       - 50,000 registered against current
       initial 1,000,000   current 800,000 -> recovered 200,000

     defaulter-initial   the morning deck. Take 50,000 OFF it and the day started from a lower
                         position, so the gap narrows -> RECOVERY GOES DOWN.

       initial 1,000,000   current 850,000 -> recovered 150,000
       - 50,000 registered against initial
       initial   950,000   current 850,000 -> recovered 100,000

   IT READ THE OPPOSITE WAY FOR ONE DAY -- positive meaning "received", so a plus took money
   off the deck -- and it cost somebody an evening:

     "yesterday i filled -500,000 at current def it didnt work but filling positive worked and
      increased recovered amount, expectation is i was reducing current amount in the defaulter
      list yet putting a positive is what worked"

   NOT CLAMPED, either. A floor at zero is the same fault in a quieter form: the code deciding
   that part of what was typed does not count, and saying nothing about it.

   WHERE IT LANDS: the deck the row NAMES, on the day it names -- "that initial deck or any
   current available". A caller has already resolved which deck it is reading (a date, a type
   and a weekday), so the correction goes onto that one, whichever weekday's it turned out to
   be. A team-day the deck never covered gets a cell made for it, same as the expected side.

   THE ONE THING IT WILL NOT DO IS INVENT A PAIR. Recovery is only measured on a day where BOTH
   decks were uploaded; a correction on a day with no pair leaves that day contributing nothing,
   because "we did not measure recovery" and "recovery was nil" are different facts and the
   register cannot turn one into the other. */
/* THE ARREARS BOOKS RETIRED ONCE, AND ARE BACK -- BY INSTRUCTION, BOTH TIMES.
   =====================================================================================
   They were retired because the correction arrives on its own:

     "we shouldnt miamala iliyonasia kwenye recovery since ikisolviwa itakuwa recovered as
      usual so leave only expected in iliyonasia"

   A payment the arrears deck missed is not lost -- when it is sorted out the customer's
   arrears fall on the next deck and the recovery walk sees the drop, as recovery. Registering
   it here as well counted the SAME shilling twice: once as a correction now, and once as
   recovery when the deck caught up.

   They are open again, asked for in those words:

     "we need to adjust defaulter initial and current too"
     "do as expected just manual add or reduce the amount to the customer or team as i input!"

   So they behave EXACTLY as the expected books do, and that is the whole specification: the
   amount is ADDED to the figure the book stores, for the team-day it names, with the sign that
   was typed and no floor under it. No stand-down, no cleverness, nothing inferred --

     "the system should not decide what i need, but what i input is the decision"

   -- and see withAdjDef_ for the day that rule had to be written down, when this fold read a
   minus as a debt going on and the person who typed it watched recovery move the wrong way.

   WHICH MEANS THE DOUBLE COUNT IS REAL AGAIN, AND IT IS A PERSON'S JOB, NOT THE CODE'S. Take
   500,000 off defaulter-current today and recovery rises today; when tomorrow's deck carries
   the same payment, recovery rises again for the same shilling unless somebody deletes the
   row. The Iliyonasia tab lists every row for exactly that reason. This was weighed and
   chosen: an operator who can see the whole register and correct it beats a rule that silently
   overrides what they typed.

   AND THE TWO BOOKS PULL OPPOSITE WAYS, which is arithmetic rather than a rule: recovery is
   morning arrears minus evening arrears, so an amount added to defaulter-initial raises
   recovery and the same amount added to defaulter-current lowers it. The drawer says which way
   before the row is saved, so nobody has to hold it in their head. */
export const ADJ_ARREARS_TARGETS = ['defaulter-initial', 'defaulter-current'];
/* THE DAY THEY REOPENED. An arrears row filed on or before this day was sitting in a dormant
   book -- it did not move recovery yesterday and it does today -- so the register flags it for
   a second look rather than letting old entries change a figure unannounced. A date rather
   than a column on the row, because nothing was written on those rows at the time to
   distinguish them: when each was FILED (`created_at`, not the report date it names) is the
   only record of which side of the change it falls. */
export const ADJ_ARREARS_REOPENED = '2026-09-17';
export const ADJ_ALL_TARGETS = [...ADJ_RECEIVED_TARGETS, ...ADJ_ARREARS_TARGETS];

/* ---------------------------------------------------------------- READ IT ONCE, NOT PER SCREEN
   "Mind you we aint interfering app efficiency and speed : postgres issues"

   Fair. The first version of this asked the database once per screen, per range -- which on a
   dashboard meant twice in one request, and on the phone's bar twice more. On a throttled
   instance that is exactly the kind of drip nobody notices until it is everywhere.

   So the register is read WHOLE and REMEMBERED, the same way `settings` and `teams` already are
   in portal-core: it is a hand-typed book of tens of rows -- config-sized, not book-sized --
   filtering it by date on the wire saves nothing and costs the sharing. One read per database
   client per minute now serves every screen and every handset behind it, and a second caller in
   the same request pays nothing at all.

   IN-FLIGHT IS SHARED TOO. Without that, the dashboard's two callers both miss the cold cache
   in the same millisecond and both go to the database -- which is the shape that took this
   system down once already (see the note in supabase.js).

   AND A WRITE DROPS THE MEMO, so a PMO who registers a payment sees it on the next screen they
   open rather than up to a minute later.

   THE MISSING TABLE IS REMEMBERED TOO, AND THAT PART IS NOT AN OPTIMISATION. db/RUN-ME-015 is
   pasted in by hand like every migration here, so on a deployment where it has not been run,
   every one of these reads is a query Postgres REJECTS -- and logs as an error. The Supabase
   report showing twelve thousand Postgres errors is what a fallback that keeps asking looks
   like from the database's side. Asked once every five minutes instead of on every screen, the
   same fallback behaves identically and stops shouting. Same rule as knownMissing() for the
   totals functions in snapshot-totals.js, for the same reason. */
const ADJ_TTL_MS = 60000;
const ADJ_MISSING_TTL_MS = 5 * 60 * 1000;
const ADJ_FAILED_TTL_MS = ADJ_TTL_MS;          // a read that failed is asked again no sooner than one that answered: a slow database is not asked more
const adjCache = new WeakMap();

/* AND IT NEVER MAKES ANYBODY WAIT. Rule 1 in CLAUDE.md, applied honestly rather than only
   counted: this register rides on /api/call now -- twice on the phone's summary strip, once
   inside buildDashboard for today's Col and once for the week's -- and the database it reads
   has been running Unhealthy at 83% RAM. Counting the read was not enough. A read that is
   ONE of thirty on a path is still a read that can HANG, and a hang on that path is three
   hundred officers looking at a spinner because a report figure could not be corrected.

   So every caller gets an answer within a budget or gets null, and null means "the figures are
   exactly what the decks say" -- the same answer a deployment without the table gets, which is
   a state this whole file is already built to be correct in. The read runs on and fills the
   memo for the next caller; nothing is cancelled, because cancelling would not give the
   database its time back.

   A slow database is not a reason to slow the phone down. It is a reason to ask it for less
   and draw the screen. */
export const ADJ_BUDGET_MS = 1500;
function within_(p, ms, fallback) {
  let t = null;
  const late = new Promise(res => { t = setTimeout(() => res(fallback), ms); if (t.unref) t.unref(); });
  return Promise.race([p.then(v => { clearTimeout(t); return v; }, () => { clearTimeout(t); return fallback; }), late]);
}

/** Called by every write to the register, so an admin sees their own entry immediately. */
export function noteAdjustmentsWritten(db) { adjCache.delete(db); }

/* =====================================================================================
   WRITTEN-OFF CUSTOMERS, LEFT OUT OF A TEAM'S ARREARS -- the same place, the same two books.
   =====================================================================================
     "Already written off customer's arreas shouldn't count to total arreas of a team like a
      team has 100m total def of 40 customers and 3 have 2m, so total arrea of the team should
      count 98m" -- the owner, 29 Nov 2026 (handbook Part 176)

   The admin confirms a write-off on the Write-off tab (writeoff.js). What the confirmed
   customers owe on each day's CURRENT deck is asked of the database ONCE (writeoff_cells,
   db/RUN-ME-095: per team and day, the amount and how many customers), and it comes off the
   team's totals HERE, in the same two folds the register already goes through (withAdjDef_ for
   the team-day rows, standingWithAdj for the one recovery rule), so no screen holds a second
   copy of the rule and a screen that applies the register to the arrears gets this for free.

   THE SAME AMOUNT COMES OFF BOTH BOOKS, on the day: the initial total and the current total
   lose what the confirmed customers owe on that day's current deck. Recovery is initial less
   current, so it does not move -- the part of a confirmed customer's debt that is PAID still
   shows as recovery (the morning figure keeps it, the evening figure no longer has it), which is
   exactly "to acknowledge staff effort" without writing the same shilling into the register as
   well (the register's own warning: a payment registered AND seen on the next deck counts
   twice). What it does change is the stock: the team's arrears and its customers read without
   the written-off ones.

   NOT THE REGISTER'S WAY, AND WHY: a register row is one day's hand-typed correction and the
   book reads the whole table once a minute; a write-off lasts for ever and applies to every
   day's deck, so it is asked of the decks instead and never written into the register.

   IT NEVER HOLDS ANYBODY UP. It is read inside the same wave as the register, behind its own
   one-minute memo and its own time limit on the call path (the phone's summary strip is built
   from the shared dashboard); not answered in time, or the function not installed (RUN-ME-095
   not run), or any failure, means null and every figure is exactly what the decks say -- the
   same answer a book without the file gets, which the Write-off tab says in words.

   IT IS NEVER READ DURING AN UPLOAD, and the call app's own lists do not read it: the callers
   that must not (call-core, the annual deck) pass `leftOut: false`. */
export const ADJ_WRITEOFF_FN = 'writeoff_cells';
export const ADJ_WRITEOFF_FILE = 'db/RUN-ME-095';
const WO_TTL_MS = 60000;                       // a reading is fresh this long
const WO_STALE_OK_MS = 10 * 60 * 1000;         // and the last GOOD reading stands in this long when a fresh one cannot be had (STALE_OK_MS in supabase.js, #767)
const WO_MISSING_TTL_MS = 5 * 60 * 1000;       // the function is not installed: not asked again for this long
const WO_FAILED_TTL_MS = 2 * 60 * 1000;        // it failed (a statement timeout is the usual way): not asked again for this long
const WO_STUCK_MS = 90 * 1000;                 // a reading still pending after this long is not joined: the next caller starts another (Part 160, DATA_STUCK_MS)
const WO_MAX_KEYS = 24;                        // windows kept in memory for each database client: the week bar's arrows can ask for as many weeks as a person presses
const WO_MAX_DAYS = 62;
const woCache = new WeakMap();                 // db -> { keys: Map('from|to' -> { at, cells, latest, pending, startedAt }), missingAt, failedAt }
const woMissing_ = e => /could not find the function|does not exist|PGRST202|42883|in the schema cache/i.test(String((e && e.message) || e || ''));
/** Called by every confirm and unconfirm, so an admin sees their own write-off on the next screen -- and, through the answer cache's hook below, by every
    upload and every other write that drops the answers: a deck of a new day has a cell the memory cannot know. */
export function noteWriteoffChanged(db) { woCache.delete(db); }
onAnswersChanged(noteWriteoffChanged);

/** THE DAYS A SCREEN ASKS THE WRITE-OFF CELLS FOR -- ONE RULE, HERE, so that no screen can ask for the wrong ones.
    A screen that draws a week's decks names that week's Monday (`weekMon`); the cells are asked for from there to the week's Sunday, never past today (no deck is
    dated in the future). For the CURRENT week the window starts a week before TODAY instead of on the Monday: on a weekday the dashboard draws the newest deck of
    today's weekday, and until today's current file lands (about 20:00; the morning file comes at about 05:00) that is last week's, a deck dated before this Monday. A
    window that began on the Monday never held its cell, so for the whole working day the phone's T.DEF and the shared dashboard's stock read without the write-off
    (the second reader's finding A1, Part 176 addendum 1). Eight days cost the database one read, the same as five, and every screen that asks for "this week" shares it. */
export function writeoffWindow_(weekMon, nowMs) {
  const at = nowMs || Date.now();
  const mon = String(weekMon || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(mon)) return null;
  const today = todayKey(at);
  const sun = addDaysKey(mon, 6);
  const to = sun < today ? sun : today;
  const from = mon >= weekMondayKey(at) ? addDaysKey(today, -7) : mon;
  return { from: from > to ? to : from, to };
}

const woState_ = db => {
  let st = woCache.get(db);
  if (!st) woCache.set(db, st = { keys: new Map(), missingAt: 0, failedAt: 0 });
  return st;
};

/** THE CONFIRMED WRITE-OFFS' CELLS for [from, to], read ONCE for each window and each minute, shared while in flight, and NEVER A REASON TO WAIT.
    Answers { cells, latest, state }. `cells` is [{ team, date, arrears, n }] or null. `latest` is the date of the newest current deck on or before `to`, which the
    function says itself, so a screen can tell "nothing is left out on the newest deck" from "nothing was read". `state` is
      'ok'      read fresh (this minute),
      'stale'   the last good reading, because a fresh one is on its way or could not be had (never older than ten minutes),
      'missing' the function is not installed (RUN-ME-095 not run),
      'failed'  it failed lately and there is no good reading to stand in,
      'late'    a budgeted caller would not wait for a first reading that is not in yet,
      'none'    nothing to ask (no client, an unreadable or over-long window).
    `budgetMs` above nought is what the call path passes (the phone's strip is built from the shared dashboard). That caller takes whatever is in memory AT ONCE, and
    waits only for a FIRST reading, and then only for what is left of the budget counted from when the reading STARTED, so a function that is slow or never answers is paid
    for once and not again by every strip that follows it (the second reader's finding A4). A caller with no budget (a report, the tab) waits for the answer.
    One failure does not switch the other windows off, and it never throws a good reading away (finding A3): a failed or timed-out function is not asked again for two
    minutes, and for those two minutes the last good reading, if there is one, stands in. */
async function woRead_(db, from, to, nowMs, budgetMs = 0) {
  const nothing = state => ({ cells: null, latest: null, state });
  if (!db || typeof db.rpc !== 'function') return nothing('none');
  const f = String(from || '').slice(0, 10);
  let t = String(to || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !/^\d{4}-\d{2}-\d{2}$/.test(t) || f > t) return nothing('none');
  const at = nowMs || Date.now();
  /* NO DECK IS DATED IN THE FUTURE: a week that runs on to its Sunday is asked for to today, so the screens that read "this week" with different ends share ONE read of the
     database (the dashboard asks to today, the weekly report to Sunday), and a window that begins after today holds nothing. */
  const today = todayKey(at);
  if (t > today) t = today;
  if (f > t) return { cells: [], latest: null, state: 'ok' };
  if ((Date.parse(t + 'T00:00:00Z') - Date.parse(f + 'T00:00:00Z')) / 86400000 > WO_MAX_DAYS) return nothing('none');   // a year-long window is not a question for this
  const st = woState_(db), key = f + '|' + t, hit = st.keys.get(key);
  const good = hit && hit.cells ? hit : null;
  const age = good ? at - good.at : Infinity;
  if (good && age < WO_TTL_MS) return { cells: good.cells, latest: good.latest, state: 'ok' };              // fresh: no failure anywhere else matters
  const stale = good && age < WO_STALE_OK_MS ? { cells: good.cells, latest: good.latest, state: 'stale' } : null;
  if (st.missingAt && (at - st.missingAt) < WO_MISSING_TTL_MS) return nothing('missing');
  if (st.failedAt && (at - st.failedAt) < WO_FAILED_TTL_MS) return stale || nothing('failed');
  /* A reading in flight is JOINED; one that has been running too long is left to finish or to die, and a new one is started. */
  let entry = hit && hit.pending && (at - hit.startedAt) < WO_STUCK_MS ? hit : null;
  if (!entry) {
    entry = { at: good ? good.at : 0, cells: good ? good.cells : undefined, latest: good ? good.latest : null, pending: null, startedAt: at };
    st.keys.set(key, entry);
    const mine = entry;
    entry.pending = (async () => {
      try {
        const { data, error } = await db.rpc(ADJ_WRITEOFF_FN, { p_from: f, p_to: t });
        if (error) throw error;
        const cells = (data && Array.isArray(data.cells) ? data.cells : []).map(c => ({
          team: String(c.team == null ? '' : c.team), date: String(c.date || '').slice(0, 10), arrears: num(c.arrears), n: Math.max(0, Math.round(num(c.n))) }))
          .filter(c => c.date);
        const latest = data && data.latest ? String(data.latest).slice(0, 10) : null;
        if (st.keys.get(key) === mine) st.keys.set(key, { at, cells, latest });
        st.missingAt = 0; st.failedAt = 0;
        return { cells, latest };
      } catch (e) {
        if (st.keys.get(key) === mine) { if (mine.cells) st.keys.set(key, { at: mine.at, cells: mine.cells, latest: mine.latest }); else st.keys.delete(key); }
        if (woMissing_(e)) st.missingAt = at; else st.failedAt = at;
        return null;
      }
    })();
    if (st.keys.size > WO_MAX_KEYS) {                       // memory: the oldest reading that is not in flight goes
      let oldest = null;
      for (const [k, v] of st.keys) if (k !== key && !v.pending && (oldest == null || v.at < st.keys.get(oldest).at)) oldest = k;
      if (oldest != null) st.keys.delete(oldest);
    }
  }
  const pending = entry.pending;
  const answer = r => r ? { cells: r.cells, latest: r.latest, state: 'ok' } : (stale || nothing(st.missingAt ? 'missing' : 'failed'));
  if (!(budgetMs > 0)) return answer(await pending);
  if (stale) return stale;                                  // a budgeted caller never waits for the refresh of something it already holds
  const left = budgetMs - (at - entry.startedAt);
  if (left <= 0) return nothing('late');
  const r = await within_(pending, left, undefined);
  return r === undefined ? nothing('late') : answer(r);
}

async function readAdjustments(db, nowMs) {
  const at = nowMs || Date.now();
  const hit = adjCache.get(db);
  if (hit) {
    if (hit.missingAt && (at - hit.missingAt) < ADJ_MISSING_TTL_MS) return null;
    if (hit.failedAt && (at - hit.failedAt) < ADJ_FAILED_TTL_MS) { noteReadFailed(db, 'pmo_adjustments'); return null; }
    if (hit.pending) return hit.pending;
    if (hit.rows && (at - hit.at) < ADJ_TTL_MS) return hit.rows;
  }
  const pending = (async () => {
    try {
      /* WHOLE, AND FIVE COLUMNS. The reason and who typed it belong to the Iliyonasia tab,
         which reads the table itself. A collection figure needs the team, the book, the amount
         and the day -- and the REF, because commission on the early-collection scheme is paid
         per customer rather than on a percentage, and a customer is a ref. */
      const rows = await fetchAll(() => db.from('pmo_adjustments')
        .select('team, target, amount, adj_date, ref'));
      adjCache.set(db, { at: Date.now(), rows });
      return rows;
    } catch (e) {
      // db/RUN-ME-015 not run here. Remembered, so the next screen does not ask again and get
      // the same rejection logged against the database a second time.
      if (tableNotThere(e)) { adjCache.set(db, { at, missingAt: Date.now() }); return null; }
      // Any other failure: the screens go on without the register for a moment, and nothing is locked or kept from that (read-failures.js).
      noteReadFailed(db, 'pmo_adjustments', e);
      adjCache.set(db, { at, failedAt: Date.now() });
      return null;
    }
  })();
  adjCache.set(db, { at: (hit && hit.at) || 0, rows: hit && hit.rows, pending });
  return pending;
}

/** THE CONFIRMED WRITE-OFFS, LOOKED UP: one cell for each team and day, for the teams `user` may see. Two spellings of one team (K) are ONE team, so their cells ADD
    (the second reader's finding F7); `of(team, date)` is one team's cell on one day ({ team, date, amount, n }) or null, `on(date)` is every team's cell on a day. */
function woLookup_(r, user) {
  const by = new Map();
  for (const c of (r.cells || [])) {
    if (!teamAllowed(user, c.team)) continue;
    const k = K(c.team) + '|' + c.date, w = by.get(k);
    if (w) { w.amount += c.arrears; w.n += c.n; } else by.set(k, { team: c.team, date: c.date, amount: c.arrears, n: c.n });
  }
  return { cells: [...by.values()], latest: r.latest || null, state: r.state,
    of: (team, date) => by.get(K(team) + '|' + String(date || '').slice(0, 10)) || null,
    on: date => { const d = String(date || '').slice(0, 10); return [...by.values()].filter(c => c.date === d); } };
}

/** WHAT THE CONFIRMED WRITE-OFFS OWE for a window, for the teams `user` may see, for the Write-off tab's own words:
    { cells: [{ team, date, amount, n }] | null, latest, state } -- see woRead_ for the states. The very reader (and memory) the folds use, so the tab and the dashboard
    cannot say two things. */
export async function writeoffCellsFor_(db, user, { from, to, nowMs = 0 } = {}) {
  const r = woLookup_(await woRead_(db, from, to, nowMs), user);
  return { cells: r.state === 'none' || r.state === 'missing' || r.state === 'failed' || r.state === 'late' ? null : r.cells, latest: r.latest, state: r.state };
}

/** THE CELLS A REPORT DRAWS A WEEK WITH, for a report that has no use for the register (the leader reports' team progress): { of(team, date), on(date), cells, latest,
    state } for the week whose Monday is `weekMon`, by the one window rule (writeoffWindow_), from the one reader and its memory. */
export async function writeoffForWeek_(db, user, { weekMon, nowMs = 0, budgetMs = 0 } = {}) {
  const w = writeoffWindow_(weekMon, nowMs);
  return woLookup_(w ? await woRead_(db, w.from, w.to, nowMs, budgetMs) : { cells: null, latest: null, state: 'none' }, user);
}

export async function adjReceived_(db, user, { from, to, budgetMs = 0, leftOut = true, woWeek = null, nowMs = 0 } = {}) {
  /* `budgetMs` is passed by everything on the call path and by nothing else: a report can wait
     for its own correction, the phone cannot. See ADJ_BUDGET_MS above.

     THE WRITTEN-OFF CELLS ARE ASKED FOR IN THE SAME BREATH, each read with its own time limit, so a slow
     one can never take the register's answer with it (see the note above readWriteoff). `leftOut: false`
     is what a caller says when it must not read them (the call app's own lists, the annual deck);
     `woWeek` is the Monday of the week the caller draws the decks of: the days the cells are asked for come from writeoffWindow_, the one rule, and not from the register's own
     `from`/`to`, which are wider and mean something else. A caller that passes no week gets the register's own window. The call path's budget applies to the cells too, and
     means what it says there: take what is in memory at once, wait only for a first reading (see woRead_). */
  const regAsk = budgetMs > 0 ? within_(readAdjustments(db), budgetMs, null) : readAdjustments(db);
  const ww = woWeek ? writeoffWindow_(woWeek, nowMs) : null;
  const woAsk = leftOut === false ? Promise.resolve({ cells: null, latest: null, state: 'none' })
    : woRead_(db, ww ? ww.from : from, ww ? ww.to : to, nowMs, budgetMs);
  const [all, woRaw] = await Promise.all([regAsk, woAsk]);
  const wo = woLookup_(woRaw, user);
  if (all == null && !wo.cells.length) return null;      // db/RUN-ME-015 not run here (and nothing written off) -- reports are unchanged
  /* THE DATE WINDOW, APPLIED HERE. It used to be a `gte`/`lte` on the wire; on tens of rows
     that is a round trip to save nothing, and it is what stopped the register being shared
     between two callers asking for two different ranges in one request. */
  const rows = (all || []).filter(r => {
    const d = String(r.adj_date || '').slice(0, 10);
    return d >= from && d <= to;
  });
  /* KEYED BY TARGET, because the two books are two different figures. `expected-current` is
     the day's collection sheet and `expected-initial` is the early-collection one -- a
     correction to one is not a correction to the other, and adding them together would move
     Col by an Early Col figure and be impossible to find afterwards. */
  const byTeam = new Map(), byDay = new Map(), byCell = new Map(), byRef = new Map();
  const total = {}, seen = {};
  let unattributed = 0;
  const add = (m, k, a) => m.set(k, (m.get(k) || 0) + a);
  for (const r of (rows || [])) {
    const tg = String(r.target);
    // All four books now. The arrears pair was parked until somebody said which way it read;
    // they have -- see ADJ_ARREARS_TARGETS above.
    if (!ADJ_ALL_TARGETS.includes(tg)) continue;
    const a = num(r.amount);
    if (!r.team) { unattributed += a; continue; }
    if (!teamAllowed(user, r.team)) continue;
    /* ONE EXPECTED ENTRY, BOTH EXPECTED BOOKS.
         "single input of Miamala should reflrct in both initial and current expected reports
          since miamala are always already collected so early collection officers are
          lalamenting why it doesnt count for them" -- the owner, 23 Nov 2026.
       A Miamala is money RECEIVED and verified: it is collected on the day (the current sheet)
       and it was collected early (the initial sheet) alike, so an entry filed against EITHER
       expected book counts in BOTH, wherever a collection figure is read -- the day's Col, the
       early collection, the commission count of customers (adjCountableRefs_), the month
       ledger. One rule, here, where the register is keyed; the row keeps the book it was typed
       against (the register is the record of what was typed). The arrears pair is untouched:
       the morning and evening decks are two different positions, not two readings of one
       payment. A payment filed TWICE, once against each book, now counts twice; db/RUN-ME-086
       lists such pairs on the live book. */
    const books = ADJ_RECEIVED_TARGETS.includes(tg) ? ADJ_RECEIVED_TARGETS : [tg];
    const d = String(r.adj_date || '').slice(0, 10);
    const ref = String(r.ref == null ? '' : r.ref).trim();
    for (const b of books) {
      add(byTeam, b + '|' + K(r.team), a);
      /* PER DAY AS WELL AS PER TEAM, because a report that applies a correction to its team
         table and not to its day strip shows two figures for the same money on the same screen
         -- and only after a correction, which is exactly when somebody is already hunting a
         discrepancy. Every figure on a report moves together or none of them does. */
      if (d) {
        add(byDay, b + '|' + d, a); add(byCell, b + '|' + r.team + '|' + d, a);
        /* NETTED PER REF AS WELL, for the commission side. Two rows against the same customer on
           the same day are ONE customer -- a second entry is a correction to the first, not a
           second person paying -- and a ref whose entries net to nothing or less is not somebody
           who paid at all. Both of those are decided here, once, rather than by whoever counts. */
        if (ref) add(byRef, b + '|' + r.team + '|' + d + '|' + ref, a);
      }
      total[b] = (total[b] || 0) + a;
      seen[b] = (seen[b] || 0) + 1;
    }
  }
  /* WHAT THE CONFIRMED WRITE-OFFS OWE, per team and deck day, for the teams this caller may see.
     `woOf(team, date)` is one team's cell on one day ({ amount, n }) or null; `woOn(date)` is
     every team's cell on a day; `woCells` is the lot. The folds below subtract these, equally
     from both arrears books -- see the note above readWriteoff. */
  return { total, seen, unattributed,
    woCells: wo.cells,
    woOf: wo.of,
    woOn: wo.on,
    /* HOW THE CELLS WERE READ ('ok', 'stale', 'missing', 'failed', 'late', 'none': see woRead_) and the date of the newest current deck the function knows, so a screen can say
       what it did not do (CLAUDE.md section 2) instead of printing a figure that looks complete. */
    woState: wo.state, woLatest: wo.latest,
    of: (target, team) => byTeam.get(target + '|' + K(team)) || 0,
    onDay: (target, date) => byDay.get(target + '|' + String(date).slice(0, 10)) || 0,
    /* The register rows themselves, netted per team per day, for a caller that fills cells
       rather than adding to a finished total. Same rows, one grouping further down. */
    cells: target => [...byCell.entries()]
      .filter(([k]) => k.startsWith(target + '|'))
      .map(([k, amount]) => { const p = k.split('|'); return { team: p[1], date: p[2], amount }; }),
    /* THE CUSTOMERS THE REGISTER NAMES, one entry per ref per team per day, with what that
       ref nets to. Only rows that CARRY a ref appear: an entry with no ref is money that
       cannot be attributed to a person, and inventing a person to pay somebody for would be
       worse than paying nothing. */
    refCells: target => [...byRef.entries()]
      .filter(([k]) => k.startsWith(target + '|'))
      .map(([k, amount]) => { const p = k.split('|'); return { team: p[1], date: p[2], ref: p[3], amount }; }) };
}

/* =====================================================================================
   PAYING FOR A CUSTOMER, AND NOT PAYING FOR THEM TWICE.
   =====================================================================================
     "yes keep commission on the register: everywhere the amount was registered it must apply
      so even commissions too and they are the most complaining on this part"
     "so check the deck by customer ref no and status not amounts"

   THE TWO SCHEMES ARE PAID DIFFERENTLY, and that is why applying the amount was only half the
   job. PMO Collection is paid by BAND on the day's collection percentage, so a registered
   payment moves the percentage and therefore moves the money -- that half worked the moment the
   amount was applied. Early Collection is paid PER CUSTOMER: so many PAID or OVERPAID, times a
   rate. An Iliyonasia has no customer row, so it moved that officer's percentage and left their
   shillings exactly where they were. They are the ones complaining, and they were right to.

   SO A REGISTERED PAYMENT COUNTS AS ONE COLLECTED CUSTOMER -- if it names one. A register row
   with a REF is a person; a row without one is money that cannot be attributed to anybody, and
   inventing a person to pay somebody for is worse than paying nothing. A ref whose entries net
   to zero or less is not somebody who paid.

   AND THE DECK IS CHECKED BY REF AND STATUS, NEVER BY AMOUNT. When the corrected sheet finally
   arrives with that customer marked PAID, the deck and the register would each pay for them --
   the same person, twice, on a screen that decides what people are owed. So before a ref is
   counted, that day's book is asked one question about it: does this customer already read PAID
   or OVERPAID here? If so the register does not pay for them again; the deck already has.
   Comparing AMOUNTS would be the wrong test -- a part payment, a rounding, a customer who paid
   twice, and it silently pays or silently does not. A status is what the sheet actually asserts.

   IT IS A NARROW READ, AND USUALLY NO READ AT ALL. Only the refs the register itself names are
   asked about -- tens of them, by primary-key-shaped `in (...)`, over the days already in hand
   -- and a range with no ref-carrying rows in it does not go to the database at all. It is
   called from the commission board and from nowhere else: this is the one screen where the
   count decides money, and the count is not worth a read on any screen where it is decoration.

   Where the migration has not been run, or the read fails, NOTHING is counted. Paying nobody by
   accident is a complaint; paying twice by accident is a loss and an argument. */
export async function adjCountableRefs_(db, adj, { target, from, to }) {
  /* Never called from the call path -- the commission board is a portal screen -- so this one
     has no budget and is allowed to take the time it needs to be right about somebody's pay. */
  const empty = new Set();
  if (!adj) return empty;
  /* Positive only. A negative entry is money going back out -- a correction to a correction --
     and it does not make somebody a paying customer. */
  const named = adj.refCells(target).filter(c => c.amount > 0);
  if (!named.length) return empty;
  const refs = [...new Set(named.map(c => c.ref))];
  let rows = [];
  try {
    /* BOTH SHEETS ARE ASKED, since 23 Nov 2026 (Part 132): one Miamala counts on both expected books, so a
       customer the deck already shows PAID on EITHER sheet that day has been paid for by the deck, and the
       register must not pay for them a second time on either scheme. (Until then the sheet of the row's own
       book was asked alone, which is the same answer for a row that reaches one book only.) */
    rows = await fetchAll(() => db.from('repayment_snapshots')
      .select('ref, team, snapshot_date, todays_status')
      .in('ref', refs)
      .gte('snapshot_date', from).lte('snapshot_date', to));
  } catch (e) {
    return empty;                       // cannot check -- so do not pay. See above.
  }
  const already = new Set();
  for (const r of (rows || [])) {
    const st = K(r.todays_status);
    if (st !== 'PAID' && st !== 'OVERPAID') continue;
    already.add(K(r.team) + '|' + String(r.snapshot_date || '').slice(0, 10) + '|' + K(r.ref));
  }
  const out = new Set();
  for (const c of named) {
    const k = K(c.team) + '|' + c.date + '|' + K(c.ref);
    if (!already.has(k)) out.add(k);
  }
  return out;
}

/* THE CORRECTION FOLDED INTO TEAM-DAY TOTALS -- ONE FUNCTION, EVERY SCREEN.
   =====================================================================================
     "the col% of excels and our system differ ... he is worried we are not including
      iliyonasia in collected"

   He was right, and the reason is the one CLAUDE.md names: the rule had TWO implementations.
   The weekly report and the leader reports applied the register by hand, each in their own
   loop; the dashboard, the Orodha, the month ledger, the month report and the presentation
   never applied it at all. So the same week's Col % read one figure on the report he posts
   and a different one on the screen the directors open, and neither of them matched the
   Excel he keeps by hand. Two answers to one question is worse than the wrong answer,
   because there is nothing to correct.

   This is now the ONE place a registered Iliyonasia meets a collection figure. It takes
   team-day totals rows -- the shape every collection screen in this system reads -- and
   returns them with the correction in:

     collected   up by the registered amount
     uncollected down by it, clamped at zero: money received is money no longer outstanding
     adjusted_amt  carried on the row, so any total built from these rows can still say how
                   much of itself is correction rather than deck

   CALL IT AFTER pickLatestBatchRows, NEVER BEFORE. These rows carry `upload_batch`, and the
   rule that decides which upload wins compares batches. A correction folded in before that
   would either be thrown away with a losing batch or -- worse -- survive as its own batch and
   push a real deck out. After the batch is resolved there is exactly one row per team per day
   and the correction has one place to land.

   A CELL IS MADE IF THERE IS NONE, and `onDate` is what makes that safe: a correction on a
   day whose sheet never arrived is precisely the case the register exists for, but a caller
   that has filtered to one day must not be handed rows from another. Callers holding a single
   resolved day pass that day; callers holding a whole resolved range pass null. */
export function withAdj_(rows, adj, target, onDate = null, countable = null) {
  if (!adj) return rows;
  /* One day, a named set of days, or null for "these rows are the whole range I read". The set
     form is for the shared dashboard, whose Expected read is today on a weekday and the whole
     week at the weekend: it has to accept every day it drew and no others. */
  const only = onDate == null ? null
    : Array.isArray(onDate) || onDate instanceof Set
      ? new Set([...onDate].map(d => String(d).slice(0, 10)))
      : String(onDate).slice(0, 10);
  const inRange = d => only == null || (only instanceof Set ? only.has(d) : d === only);
  const cells = adj.cells(target).filter(c => inRange(c.date));
  if (!cells.length) return rows;
  /* HOW MANY CUSTOMERS THIS CORRECTION IS WORTH, per team-day -- see adjCountableRefs_. Only
     the commission board passes a set; everywhere else `paid_n` is a display count and moving
     it would change a figure nobody asked about. Null and empty behave identically, so a
     caller that asks for counting on a range with nothing countable in it gets today's
     behaviour exactly. */
  const nBy = new Map();
  if (countable && countable.size) {
    for (const c of adj.refCells(target)) {
      if (!inRange(c.date) || c.amount <= 0) continue;
      const k = K(c.team) + '|' + c.date;
      if (!countable.has(k + '|' + K(c.ref))) continue;
      nBy.set(k, (nBy.get(k) || 0) + 1);
    }
  }
  const dayOf = r => String(r.snapshot_date || '').slice(0, 10);
  const out = rows.slice();
  const at = new Map();
  for (let i = 0; i < out.length; i++) {
    const k = K(out[i].team) + '|' + dayOf(out[i]);
    if (!at.has(k)) at.set(k, i);
  }
  for (const c of cells) {
    const k = K(c.team) + '|' + c.date;
    const n = nBy.get(k) || 0;
    const i = at.get(k);
    if (i == null) {
      at.set(k, out.length);
      out.push({ snapshot_date: c.date, snapshot_type: null, team: c.team,
        upload_batch: null, created_at: null, customers: n,
        expected_amt: 0, collected_amt: c.amount, uncollected_amt: 0,
        paid_n: n, over_n: 0, adjusted_amt: c.amount, adjusted_n: n });
    } else {
      const r = out[i];
      out[i] = { ...r,
        collected_amt: num(r.collected_amt) + c.amount,
        uncollected_amt: Math.max(0, num(r.uncollected_amt) - c.amount),
        adjusted_amt: num(r.adjusted_amt) + c.amount,
        /* PAID, not OVERPAID. The register says a payment was made and verified; nothing in it
           says it was more than what was due, and guessing the richer of the two rates would
           pay somebody for a thing nobody wrote down. */
        paid_n: num(r.paid_n) + n,
        adjusted_n: num(r.adjusted_n) + n };
    }
  }
  return out;
}
/* THE SAME FOLD, ON THE ARREARS SIDE. Deliberately its own function rather than a flag on
   withAdj_: these rows carry `arrears_amt` and nothing else that money touches, and one
   function doing both would be one `if` away from applying a payment to the wrong figure, on
   the number the Monday meeting is read from.

   THE AMOUNT IS ADDED TO THE FIGURE THE BOOK STORES. Nothing is inferred from it, and that is
   the entire rule:

     "the system should not decide what i need, but what i input is the decision"
     "if i input positive add it, if negative subtract it from that customer's stored amount"

   It used to SUBTRACT here, on the reasoning that an Iliyonasia is money received and money
   received lowers a debt. That reasoning was sound and the behaviour was still wrong, because
   it made this fold the only one of the four books that did not do what the person typed:

     "yesterday i filled -500,000 at current def it didnt work but filling positive worked and
      increased recovered amount, expectation is i was reducing current amount in the defaulter
      list yet putting a positive is what worked"

   Somebody meaning to take 500,000 OFF the evening deck typed minus five hundred thousand, and
   the system quietly read it as a debt going on. Every book now reads the same way -- the sign
   you type is the direction the stored figure moves -- and what that does to recovery follows
   from arithmetic rather than from a rule anyone has to remember: recovery is morning arrears
   minus evening arrears, so the two books pull opposite ways. The drawer says which way before
   the row is saved.

   AND IT IS NOT CLAMPED. A floor at zero would be this function deciding again, silently, that
   part of an amount does not count -- exactly the complaint above, waiting to happen on a
   reduction bigger than the deck's own figure. `recoveryByTeam` has always let recovery read
   negative for the same reason (see its note in snapshot-totals.js); a figure that looks wrong
   because somebody typed something wrong is a figure they can find and fix.

   THE DECK ITSELF IS NEVER TOUCHED. `rows` is copied and the copies carry the corrected
   figures; the uploaded snapshot keeps the amount the report arrived with --

     "these adjustments should not directly overwrite the deck b/se they could be readjusted or
      deleted and the deck og amount retains as it was in report"

   -- so deleting or editing a register row puts every screen back to the deck's own number on
   the next read, with nothing to undo. `adjusted_amt` rides along so a screen can say how much
   of what it is showing came from the register rather than from the upload.

   `onDate` is not optional here and takes no set: recovery is a per-day pairing, and a caller
   always holds one day's deck when it asks. */
export function withAdjDef_(rows, adj, target, onDate) {
  if (!adj || !onDate) return rows;
  const day = String(onDate).slice(0, 10);
  const cells = adj.cells(target).filter(c => c.date === day);
  /* THE CONFIRMED WRITE-OFFS, LEFT OUT -- the same amount from whichever book this is, so recovery
     (initial less current) does not move; see the note above readWriteoff. A team the deck does not
     carry that day has nothing to take it from, so no cell is made for it. */
  const wo = typeof adj.woOn === 'function' ? adj.woOn(day) : [];
  if (!cells.length && !wo.length) return rows;
  const out = rows.slice();
  const at = new Map();
  for (let i = 0; i < out.length; i++) {
    const k = K(out[i].team);
    if (!at.has(k)) at.set(k, i);
  }
  for (const w of wo) {
    const i = at.get(K(w.team));
    if (i == null) continue;
    const r = out[i];
    out[i] = { ...r, arrears_amt: num(r.arrears_amt) - w.amount, customers: num(r.customers) - w.n,
      wo_amt: num(r.wo_amt) + w.amount, wo_n: num(r.wo_n) + w.n };
  }
  for (const c of cells) {
    const i = at.get(K(c.team));
    if (i == null) {
      /* A TEAM-DAY THE DECK NEVER COVERED still gets a cell -- a correction against a book that
         did not arrive is exactly the case the register exists for. It carries the deck's own
         shape so whatever sums it cannot tell the difference; `customers` stays 0 because a
         correction is an amount, not a person, and a headcount must not grow by it. */
      at.set(K(c.team), out.length);
      out.push({ snapshot_date: c.date, snapshot_type: null, weekday: null, team: c.team,
        upload_batch: null, created_at: null, customers: 0,
        // No deck to start from, so the amount IS the figure -- sign and all.
        arrears_amt: c.amount, adjusted_amt: c.amount });
    } else {
      const r = out[i];
      out[i] = { ...r,
        /* The sign that was typed is the direction this moves. Not clamped, and never written
           back to the deck -- see the note above the function for both. */
        arrears_amt: num(r.arrears_amt) + c.amount,
        adjusted_amt: num(r.adjusted_amt) + c.amount };
    }
  }
  return out;
}

/** How much of a set of already-corrected rows is correction rather than deck. */
export const tAdjusted = rows => rows.reduce((s, r) => s + num(r.adjusted_amt), 0);
/** And how many of its collected CUSTOMERS came from the register rather than the deck -- so a
    commission board can say what it is paying for, and a double can be found by looking. */
export const tAdjustedN = rows => rows.reduce((s, r) => s + num(r.adjusted_n), 0);