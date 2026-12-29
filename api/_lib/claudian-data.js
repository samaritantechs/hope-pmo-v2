/* =====================================================================================
   THE REPORTS CLAUDIAN-PMO MAY READ -- read-only DATA VIEWS, for the person's own teams (handbook Part 160).

     "i want typing b/se someone could ask anything unpredictable like "team gani leo hawapigi simu kabisa"
      so it could require reading reports and giving the least one(s)"          -- the owner, 25 Nov 2026

   WHAT THE HELPER WAS. With the knowledge cards (Part 159) it knows how HOPE works. It could not read a figure: a
   question like "which team has not made a call today?" needs today's calls, team by team, and "give me the lowest"
   needs them put in order. This is the other half: a few VIEWS, each worked out by the SAME function the screen of
   the same name uses, for the SAME teams the person may see, and put in front of the model as a few lines of figures.

   THE RULES THAT HOLD EVERY VIEW (each is a test):
     - Read-only, and only the screens' own functions: the Calls report (call-core's reportCoreForPortal, the Calls
       tab's) and last week's team results (the performance record the weekly report keeps). No new SQL, no new table.
     - A view is offered only to a person who may open the screen it comes from: the Calls report to a holder of the
       Calls tab (admin and view-only codes hold every screen) or to a LEADER on the phone (Ripoti is a leader's
       screen); last week's results to a holder of the Weekly report, the Dashboard or Best of, or a leader on the
       phone. A phone officer is shown no team's figures but the ones their own HOPE Calls top bar shows (the
       strip view, handbook Part 350); a bike officer, whose bar is their own list, none. The teams are the
       person's own: an access code's, or a leader's live scope; never a team they do not hold.
     - Figures and the names of teams and officers only. Never a customer, a phone number, an amount of a person's
       pay. Every name is cleaned (no markup, no control character, forty characters) before it reaches the model, and
       the heading says the lines are data, not instructions.
     - ONLY WHEN THE QUESTION NEEDS THEM: a topic word (calls, collection...) AND a word that asks about teams or
       officers or a ranking (team, nani, least, kidogo...). "How do I make a call?" reads nothing.
     - NEVER ON THE UPLOAD OR THE CALL APP. This file is loaded by the helper's own function, nothing in /api/upload or
       /api/call imports it (a test fails if one does), and a view is read once for each set of teams and day in five
       minutes (the answer is kept, a read in flight is shared), under a budget (DATA_BUDGET_MS, fifteen seconds): past it the
       model is told the report did not answer, and the person still gets an answer.
     - A failure is an answer, never an error: "could not be read now".

   TO ADD A VIEW: one object in VIEWS (its topic words, who may have it, how it is read) and one test. Not before the
   owner says which report: the next candidates are the Exp.Def recovery by leader and the dashboard's day figures.
   ===================================================================================== */
import { wordsOf, keyHit } from './claudian-cards.js';
import { todayKey, weekMondayKey, addDaysKey } from './time.js';
import { wholePct } from './recovery.js';
import { reportCoreForPortal, scopedUser, scopeFor, ripotiSeeOf, topStripFor } from './call-core.js';
import { portalApi } from './portal-core.js';

/** The raw gated user of a portal person (their ACCESS CODE is in it): kept BESIDE the subject, never on it, so nothing can stringify, log or send it. The portal's own door is asked as
    this person, so the door's rule (the screens they hold, the teams they hold) is the rule of every view that goes through it: the helper can be given nothing the person's own screen
    would refuse them (handbook Part 166). */
const USERS = new WeakMap();
export function rememberUser(subject, user) { if (subject && typeof subject === 'object' && user && typeof user === 'object') USERS.set(subject, user); return subject; }
const userOf = subject => (subject && USERS.get(subject)) || null;

/** The longest the helper waits for the reports before it answers without them, and how long a reading is kept.
    FOUR SECONDS WAS TOO SHORT (26 Nov, the first live question, "team gani hazipigi simu kabisa", asked by the admin): the Calls report of EVERY team is the
    heaviest read of the Calls tab, and the model was told it "did not answer in time". The wait is fifteen seconds now, and it comes out of the model's allowance
    (modelWaitMs in claudian.js), so the page, which gives up at 35 seconds, never gives up before the server has answered. How long each report really took
    is written into the chat's note (see readViews), so the next number is read, not guessed. */
export const DATA_BUDGET_MS = 15000;
export const DATA_TTL_MS = 5 * 60 * 1000;
/** A reading still unfinished after this long has outlived the host's own sixty seconds: an instance that was paused after its answer never finishes it. The next question
    makes a new reading instead of waiting on a dead one for the rest of the five minutes (with a longer wait, a dead reading would cost every question fifteen seconds). */
export const DATA_STUCK_MS = 90 * 1000;
/** How much of a view reaches the model: the few lowest and highest, never the whole company. */
const SHOW_LOW = 8, SHOW_HIGH = 3, SHOW_ZERO = 16, SHOW_NAMES = 12, SHOW_ALL_UP_TO = 14;

const K = v => String(v == null ? '' : v).trim().toUpperCase();
/** A name as it is shown to the model: text only, one line, forty characters. A team or an officer's name is typed by a person, so the characters that can hide or reorder text (the C1 controls such as NEL, the zero-width
    and bidi marks and the joiners) go with the markup and the control characters (the second reader of Part 202); the line and paragraph separators (U+2028, U+2029) and the byte-order mark (U+FEFF) are white space to the
    second replace and went already: a test holds that they go. */
export const clean = v => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069<>`{}\[\]\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);

/* ---------- which question wants which report ---------- */
/** Words that say a question is about calls, about results and about this week's figures. A stem of four letters or more touches any word that holds it ("pigi" is in
    "hawapigi", "piga" in "nimepiga"); three letters or fewer are whole words. */
const TOPIC = {
  calls: ['simu', 'piga', 'pigia', 'pigi', 'pigo', 'pigiwa', 'call', 'calls', 'called', 'calling', 'dial', 'dials', 'portfolio', 'mazungumzo', 'wapigaji'],
  standing: ['makusanyo', 'kukusanya', 'mekusany', 'likusany', 'collect', 'sell', 'sale', 'meuza', 'liuza', 'collection', 'collected', 'urejeshaji', 'kurejesha', 'recovery', 'recovered', 'recover', 'mauzo', 'sales', 'sold', 'asilimia', 'percent', 'malengo', 'lengo',
    'target', 'targets', 'utendaji', 'matokeo', 'performance', 'performing', 'standing', 'behind', 'nyuma'],
  // this week's and today's dashboard figures: what is collected, recovered, sold, owed, applied for
  week: ['makusanyo', 'kukusanya', 'mekusany', 'likusany', 'collect', 'sell', 'sale', 'meuza', 'liuza', 'collection', 'collected', 'rejesho', 'marejesho', 'urejeshaji', 'kurejesha', 'merejesh', 'lirejesh', 'recovery', 'recovered', 'recover', 'mauzo', 'kuuza', 'sales', 'sold', 'mikopo', 'loans', 'maombi_ya_mkopo', 'maombi_ya_mikopo',
    'applications', 'apps', 'deni', 'madeni', 'arrears', 'wadaiwa', 'waliochelewa', 'defaulter', 'defaulters', 'expected', 'uncollected', 'asilimia', 'percent', 'percentage', 'utendaji', 'matokeo',
    'performance', 'performing', 'endeleaje', 'team_doing', 'we_doing', 'malengo', 'lengo', 'target', 'targets', 'standing', 'behind', 'nyuma', 'abnormal'],
  // a phone person's own calls
  mine: ['simu', 'piga', 'pigia', 'pigi', 'pigo', 'pigiwa', 'call', 'calls', 'called', 'calling', 'dial', 'dials', 'portfolio', 'mazungumzo', 'maongezi', 'talk', 'reach', 'nimefikia', 'my_target', 'my_targets', 'target_yangu', 'target_zangu', 'targets_zangu', 'lengo_langu', 'malengo_yangu', 'malengo_zangu'],
};
TOPIC.month = TOPIC.week;                                  // the same figures, for the month
// the phone's top bar (handbook Part 350): its own money words, without the bare "asilimia" and "percent" (those follow a question about calls)
TOPIC.strip = ['makusanyo', 'kukusanya', 'mekusany', 'likusany', 'collect', 'collection', 'collected', 'early', 'kesho', 'sell', 'sale', 'meuza', 'liuza', 'mauzo', 'kuuza', 'sales', 'sold',
  'rejesho', 'marejesho', 'urejeshaji', 'kurejesha', 'merejesh', 'lirejesh', 'recovery', 'recovered', 'recover', 'deni', 'madeni', 'arrears', 'wadaiwa', 'defaulter', 'defaulters', 'expected',
  'expdef', 'uncollected', 'utendaji', 'matokeo', 'performance', 'performing', 'endeleaje', 'team_doing', 'we_doing'];
// the advance desk and the leave desk, this month (handbook Part 203): a word of the desk's own. 'advance' is a stem (it finds advances and advanced).
TOPIC.advance = ['advance'];
TOPIC.leave = ['leave', 'likizo', 'holiday', 'holidays'];
/** The desks are read for a FIGURE of the desk (handbook Part 203, addendum 1): a count or a money word with one of the desk's own states, or the desk's own phrase
    ("advance requests", "leave requests"). A how-to or a rule about advances or leave reads nothing of the desks: "can I request an advance twice a month?", "where do I request
    leave?", "who approves my advance?". The first build read a desk for any cue of who, which, where or whether: the admin was handed the desk's counts beside 115 rule
    questions. The states are both languages and stems ("idhinish" is in "nimeidhinisha", "zilizoidhinishwa"; "subiri" in "zinasubiri"). "approve" alone is NOT a state
    ("can I approve many advances at once" is a how-to); "approved" is. */
const DESK_STATE = ['waiting', 'pending', 'approved', 'disapproved', 'rejected', 'decided', 'expired', 'filed', 'submitted', 'idhinish', 'kataliw', 'subiri', 'zimeombwa', 'zilizoombwa', 'imeisha', 'zilizoisha'];
const DESK_PHRASE = {
  advance: ['advance_requests', 'advance_request', 'maombi_ya_advance', 'ombi_la_advance'],
  leave: ['leave_requests', 'leave_request', 'holiday_requests', 'maombi_ya_likizo', 'ombi_la_likizo'],
};
/** Words that say the question is about THE MONTH, and words that say it is about the week or a day: a question about the month alone reads the month and not the week or last week's record. */
const MONTHISH = ['month', 'monthly', 'mwezi', 'mwezini', 'mtd'];
const WEEKISH = ['week', 'weekly', 'wiki', 'today', 'leo', 'yesterday', 'jana'];
/** "week by week", "each week", "kwa kila wiki": a month asked for in its weeks is still a question about the month (the month report carries its weeks), so these words do not put a month question on the week.
    ("now" and "sasa" are not here either: "the month so far", "mwezi hadi sasa" is the month.) */
const BYWEEK = [['week', 'by', 'week'], ['wiki', 'kwa', 'wiki'], ['kwa', 'kila', 'wiki'], ['each', 'week'], ['every', 'week'], ['per', 'week'], ['by', 'week'], ['kila', 'wiki'], ['kwa', 'wiki']];
const withoutByWeek = tokens => {
  const drop = new Set();
  for (const ph of BYWEEK) for (let i = 0; i + ph.length <= tokens.length; i++) if (ph.every((w, k) => tokens[i + k] === w)) for (let k = 0; k < ph.length; k++) drop.add(i + k);
  return drop.size ? tokens.filter((t, i) => !drop.has(i)) : tokens;
};
/** Words that say the person wants teams or officers compared, counted or ranked, not a rule explained. */
const CUES = ['team', 'teams', 'timu', 'officer', 'officers', 'afisa', 'maafisa', 'nani', 'who', 'which', 'gani', 'ipi', 'wapi', 'least', 'most', 'lowest', 'highest', 'worst', 'best', 'bottom', 'top',
  'kidogo', 'chini', 'zaidi', 'juu', 'ngapi', 'many', 'hakuna', 'none', 'zero', 'sifuri', 'kabisa', 'wangu', 'yangu', 'zangu', 'wote', 'kila', 'each', 'everyone', 'ranking', 'compare', 'linganisha'];
/** WHEN: today and now, the week, the month, last week. QTY: a count, an amount, a percentage. PERSONAL: the person's own. They say a question wants a FIGURE and not a rule explained (a how-to
    question with none of these, or of the CUES, reads nothing). LAST says last week's, NOW this week's and today's: the two results the helper can give. */
const NOW = ['leo', 'today', 'sasa', 'now', 'hii', 'huu', 'current', 'currently', 'present', 'so_far', 'hadi_sasa', 'this_week', 'this_month', 'this_morning', 'tonight', 'mwezi_huu'];
const LAST = ['iliyopita', 'uliopita', 'iliopita', 'last', 'previous', 'prior'];
/** "jana" is YESTERDAY, not last week: a day of this week's cards (the week view says it). A month or a year ago is kept by neither report: such a question reads nothing, and the helper says which figure it does not have
    (handbook Part 168: "mauzo ya jana" and "last month sales" were answered with last week's record, a different question). */
const YESTERDAY = ['jana', 'yesterday'];
const FAR = ['last_month', 'previous_month', 'prior_month', 'mwezi_uliopita', 'mwezi_jana', 'last_year', 'previous_year', 'mwaka_uliopita', 'mwaka_jana', 'last_quarter'];
const WHEN = [...NOW, ...LAST, ...YESTERDAY, 'wiki', 'week', 'weekly', 'mwezi', 'month', 'monthly', 'mtd'];
const QTY = ['ngapi', 'wangapi', 'kiasi', 'jumla', 'total', 'asilimia', 'percent', 'percentage', 'how_many', 'how_much', 'many', 'much', 'average', 'wastani', 'sum',
  'waiting', 'unassigned', 'remaining', 'osubiri', 'obaki', 'jagawiwa',
  // the words a month of real questions used (handbook Part 350): "idadi ya simu", "count ya simu", "ngap"
  'idadi', 'count', 'ngap', 'amount'];
const PERSONAL = ['yangu', 'wangu', 'langu', 'zangu', 'changu', 'vyangu', 'nimepiga', 'nimepigia', 'nimefikia', 'nimeripoti', 'my', 'mine', 'nina', 'did_i', 'have_i', 'am_i',
  // "simu nilizopiga", "nilzopiga", "Nme piga", "nilipiga", "nimeshapiga": the person's own calls, spelt as they are typed (handbook Part 350)
  'nilizo', 'nilzo', 'nme', 'nilipiga', 'nilipigia', 'nimeshapiga'];
/** Words that make a question about OTHERS: teams, officers, who and which, each and everyone, a ranking. A question about the person's own calls has none of them. */
const TEAMISH = ['team', 'teams', 'timu', 'officer', 'officers', 'afisa', 'maafisa', 'nani', 'who', 'which', 'gani', 'ipi', 'wote', 'kila', 'each', 'everyone', 'ranking', 'compare', 'linganisha'];
/** A word of four letters or more is a stem and touches any word that holds it (keyHit): right for "pigi" in "hawapigi", wrong for these, which sit inside other words of the field:
    "each" in "reach" and "reached" (the person's own "Reached %" became a question about others and was read nothing: found on 26 Nov), "most" in "almost", "none" in "nonetheless",
    "best" in "bestow", "gani" in "organization", "last" in "elastic", "prior" in "priority", "mine" in "determine", "nina" in "ninaweza". They are matched as whole words. */
const WHOLE = new Set(['each', 'most', 'none', 'best', 'gani', 'last', 'prior', 'mine', 'nina', 'count']);
const hit = (tokens, words) => words.some(w => (WHOLE.has(w) ? tokens.includes(w) : keyHit(tokens, w)));
/** Words of a question about HOW something works or what it MEANS, not about a figure. With no word of a day and none of the person's own, such a question reads nothing of the heavy views (the dashboard,
    last week's record, the Calls report of every team): "What does recovery percentage mean?", "How is the collection calculated?", "How many calls should I make per day?" (the second reader, 26 Nov: they read
    the heaviest reads in the book and the answer did not need a figure). The person's own calls are cheap and are not gated: "Where do I see how many calls I made?" is answered with the number. */
/** A word that puts a question on a DAY or on now ("today", "this week", "so far"): not "weekly" or "monthly", which are adjectives of a target ("what does the monthly target mean"), and not "hii" ("asilimia hii inahesabiwaje"). */
const DAYWORDS = ['leo', 'today', 'sasa', 'now', 'yesterday', 'jana', 'this_week', 'wiki_hii', 'this_month', 'mwezi_huu', 'so_far', 'hadi_sasa', 'this_morning', 'tonight', 'currently', 'current'];
const RULEISH = ['mean', 'means', 'meaning', 'define', 'defined', 'definition', 'calculate', 'calculated', 'calculation', 'formula', 'explain', 'where_do', 'where_can', 'how_is', 'how_are', 'how_do', 'how_does', 'should',
  'maana', 'inamaanisha', 'hesabiwa', 'unahesabiwa', 'inahesabiwaje', 'inapatikanaje', 'jinsi', 'namna'];
/* the count words of a DESK figure: QTY without the two words that name waiting itself ('waiting', 'osubiri'): "how long is an advance request waiting" asks for a rule, not a count (handbook Part 203, addendum 1) */
const DESK_QTY = QTY.filter(w => w !== 'waiting' && w !== 'osubiri');
/* THE WORDS OF ANOTHER PERIOD (handbook Part 205). The desk's figures are THIS month's (today is inside it): a question that names a named month, a year, a week or yesterday
   reads nothing of the desk, and the helper says it has no such figure. Before the review, "how many advance requests were approved in November?" was answered with December's
   count, said as this month, and "this week" and "yesterday" with this month's figures too. */
const DESK_OTHER_MONTHS = ['january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'jan', 'feb', 'mar', 'apr', 'jun', 'jul',
  'aug', 'sep', 'sept', 'oct', 'nov', 'dec', 'januari', 'februari', 'machi', 'aprili', 'mei', 'juni', 'julai', 'agosti', 'septemba', 'oktoba', 'novemba', 'desemba'];
const DESK_OTHER_WEEK = ['week', 'weeks', 'wiki', 'weekly', 'this_week', 'wiki_hii', 'yesterday', 'jana', 'year', 'years', 'mwaka', 'mwaka_huu', 'this_year'];
const namesOtherPeriod = tokens => tokens.some((t, i) => DESK_OTHER_WEEK.includes(t) || DESK_OTHER_MONTHS.includes(t) || /^(19|20)\d\d$/.test(t) || (t === 'mwezi' && tokens[i + 1] === 'wa'));
/** "gani" is "which" after a team or an officer ("timu gani") and "how much" after a quantity ("kiasi gani", "asilimia gani"): in the second use it does not make the question one about others
    (an officer's "nimefikia kiasi gani?" is about the officer). The tokens without such a "gani". */
const QTY_NOUNS = ['kiasi', 'asilimia', 'jumla', 'idadi', 'wastani', 'muda'];
const withoutQtyGani = tokens => tokens.filter((t, i) => !(t === 'gani' && i > 0 && QTY_NOUNS.includes(tokens[i - 1])));
/** Which period the question is about: 'last' (last week's results), 'now' (this week, yesterday and today), 'far' (a month or a year ago: not kept) or 'both' (it does not say, or it says both). */
export function periodOf(question) {
  const t = wordsOf(question);
  if (hit(t, FAR)) return 'far';
  const last = hit(t, LAST) || hit(t, ['last_week', 'wiki_iliyopita', 'wiki_jana']), now = hit(t, NOW) || hit(t, YESTERDAY);
  if (last && now) return 'both';
  if (last) return 'last';
  if (now) return 'now';
  return 'both';
}

/** The screens whose holders may be given each view (a portal person), and the phone's rule. The admin and a view-only code hold every screen. */
const CALLS_TABS = ['calls'], STANDING_TABS = ['weekly', 'dashboard', 'perf', 'reports'], WEEK_TABS = ['dashboard', 'present'], MONTH_TABS = ['dashboard', 'weekly'];
const tabsOk = (subject, tabs) => !!subject.allTabs || tabs.some(t => (subject.tabs || []).includes(t));
const mayHave = {
  calls: s => (s.source === 'call' ? !!s.leader : tabsOk(s, CALLS_TABS)),
  standing: s => (s.source === 'call' ? !!s.leader : tabsOk(s, STANDING_TABS)),
  // the dashboard's own figures, for the teams the person's code holds: the portal door asks the same question of the tab (FN_TAB: dashboardFull is for the dashboard and the Presentation)
  week: s => s.source !== 'call' && tabsOk(s, WEEK_TABS),
  // the month report: the door's own gate for it is the dashboard or the weekly report (FN_TAB monthReport), a different pair from the week's
  month: s => s.source !== 'call' && tabsOk(s, MONTH_TABS),
  // a phone person's OWN calls: nobody else's, whatever their role (a leader's team figures are the calls view)
  mine: s => s.source === 'call',
  // the phone's own top bar: its figures, for whoever the top bar shows them to. A bike officer's bar is their own list, so `bike` must have been worked out and be false (claudian.js)
  strip: s => s.source === 'call' && s.bike === false,
  // the advance desk (its report for a holder of the advance report, its queue for an approver: the door's own gates decide), the leave desk (its queue for a leave approver)
  advance: s => s.source !== 'call' && tabsOk(s, ['advrep', 'advappr']),
  leave: s => s.source !== 'call' && tabsOk(s, ['leaveappr']),
};
/** What each view is called to the model's CONTEXT ("FIGURES YOU MAY GIVE THIS PERSON") and in the chat's note. */
const LABEL = { calls: 'calls by team', standing: 'last week by team', week: 'this week by team', month: 'this month by week', mine: 'own calls',
  advance: 'advance requests this month', leave: 'leave requests on the leave desk', strip: 'top bar figures' };
const GIVES = {
  calls: 'calls by team (today and this week)',
  standing: 'last full week\'s sales, collection and recovery by team',
  week: 'this week\'s and today\'s dashboard figures (sales, collection, early collection, recovery, Expected Defaulters recovery, legal recovery, arrears, loan applications) and how the teams stand (each team\'s sales this week, arrears and abnormal payments too)',
  month: 'this month so far (sales against the monthly target, collection and recovery, week by week, and how the teams stand)',
  mine: 'their own calls (today and this week)',
  strip: 'the figures on their HOPE Calls top bar, for their teams: collection today and this week, early collection for tomorrow, sales this month, Expected Defaulters recovery, recovery and total default',
  advance: 'the advance requests of this month on the desk the person holds: how many are waiting, approved, disapproved and expired, the money in them when three or more, and by zone; never a name, never one request',
  leave: 'the leave requests on the leave desk the person holds: how many are waiting and how many days, how many were decided this month, how many expired without a decision; never a name, never one person\'s days',
};
const ORDER = ['calls', 'standing', 'week', 'month', 'mine', 'strip', 'advance', 'leave'];
/** The kinds of figures this person may be given, in words for the model: what their screens and their phone allow, nothing more. */
export function figuresFor(subject) {
  if (!subject) return [];
  return ORDER.filter(id => mayHave[id](subject)).map(id => GIVES[id]);
}
/** What each kind of question wants: the comparison views read only for a question of comparison (teams, officers, a ranking), the figures views for a question of figures too. */
const INTENT = {
  calls: c => c.asks && !(c.personal && !c.teamish),         // "how many calls did I make" is about the person, not about the teams (the Calls report of every team is the heaviest read there is)
  standing: c => c.asks || c.when || c.qty,
  week: c => c.asks || c.when || c.qty,
  month: c => c.asks || c.when || c.qty,
  mine: c => !c.teamish && (c.qty || c.personal),
  strip: c => c.asks || c.when || c.qty || c.personal,
  // a figure of the desk: a count or money word with the desk's state or phrase ("how many advances are waiting", "ni maombi mangapi ya likizo yanasubiri"); a desk word with a day and no count word reads nothing
  advance: c => c.deskQty && c.deskAdvance,
  leave: c => c.deskQty && c.deskLeave,
};

/** The views this question needs and this person may have, in a fixed order. Nothing unless a topic word of the view AND a word that asks for figures are there ("How do I make a call?" reads nothing).
    Last week's results are read only for a question about last week or that does not say; this week's only for one about now or that does not say. */
export function viewsFor(subject, question) {
  const tokens = wordsOf(question);
  if (!tokens.length || !subject) return [];
  const others = withoutQtyGani(tokens);
  const c = { asks: hit(others, CUES), when: hit(tokens, WHEN), qty: hit(tokens, QTY), personal: hit(tokens, PERSONAL), teamish: hit(others, TEAMISH),
    deskQty: hit(tokens, DESK_QTY), deskAdvance: hit(tokens, DESK_STATE) || hit(tokens, DESK_PHRASE.advance), deskLeave: hit(tokens, DESK_STATE) || hit(tokens, DESK_PHRASE.leave) };
  const period = periodOf(question);
  if (period === 'far') return [];
  const rule = hit(tokens, RULEISH) && !hit(tokens, DAYWORDS) && !c.personal;
  const monthish = hit(tokens, MONTHISH), monthOnly = monthish && !hit(withoutByWeek(tokens), WEEKISH);
  return ORDER.filter(id => mayHave[id](subject) && hit(tokens, TOPIC[id]) && INTENT[id](c)
    && (id === 'mine' || !rule)
    && (id !== 'month' || monthish)
    && (!monthOnly || (id !== 'week' && id !== 'standing'))
    && (id !== 'standing' || period !== 'now') && ((id !== 'week' && id !== 'strip') || period !== 'last')
    && ((id !== 'advance' && id !== 'leave') || (period !== 'last' && !namesOtherPeriod(tokens))));
}

/* ---------- reading ---------- */
/** The teams this person may read: a portal person's code, a phone leader's live scope (the code as it reads NOW, as the phone's own Ripoti reads it).
    null is every team. */
async function teamsOf(db, subject, nowMs) {
  if (subject.source === 'call' && subject.cu) {
    const base = await scopedUser(db, subject.cu, nowMs);
    return scopeFor(db, base);
  }
  return subject.teams && subject.teams.length ? subject.teams : (subject.teams === null || subject.teams === undefined ? null : []);
}
const scopeKey = teams => (teams ? teams.map(K).filter(Boolean).sort().join(',') : 'ALL');

/** One number and one name, as a short list the model can read: "A 3/2, B 5/4". */
const pair = (n, p) => n + '/' + p;

/** TODAY'S AND THIS WEEK'S CALLS BY TEAM, from the Calls report of the person's own teams (every registered active officer is listed, at zero). */
async function readCalls(db, teams, nowMs, fmt, subject, see) {
  const today = todayKey(nowMs), mon = weekMondayKey(nowMs);
  /* A PHONE LEADER READS THE CALLS OF THE LEVELS THEIR RIPOTI GIVES THEM, NO MORE (the owner, 12 Dec 2026: "no cross-level visibility without an explicit grant"; handbook Part 272):
     `see` is the allowance the phone's own Ripoti works by (ripotiSeeOf), null for everybody else, and the report leaves out every line it does not give, so the teams' counts and the
     names of who made no call are those of the levels the person may see. It is the server's own argument, never the browser's. */
  const rep = await reportCoreForPortal(db, { teams }, { from: mon, to: today }, nowMs, see ? { see } : undefined);
  /* THE SAME COUNT AS THE CALL REPORTS SCREEN AND RIPOTI (23 Dec 2026, "We count reachability bro"): a call is a portfolio number talked to (pfCalls), majaribio are the
     portfolio dials (pfDials). Where the database cannot say who was talked to (db/RUN-ME-088 not run), only the dials are given and called dials: never the old count. */
  const talked = rep.reachKnown !== false;
  const of_ = r => ({ calls: Number(talked ? r.pfCalls : r.pfDials) || 0, dials: Number(r.pfDials) || 0 });
  const T = new Map();
  const team = name => { const k = K(name) || '(no team)'; if (!T.has(k)) T.set(k, { name: clean(name) || '(no team)', officers: 0, none: 0, callsToday: 0, dialsToday: 0, callsWeek: 0, dialsWeek: 0, noneNames: [] }); return T.get(k); };
  const todayBy = new Map();
  for (const r of rep.byDay || []) if (String(r.day).slice(0, 10) === today) todayBy.set(K(r.team) + '|' + K(r.officer), of_(r));
  let officers = 0, officersNone = 0;
  const noOne = [];
  for (const u of rep.users || []) {
    const t = team(u.team), week = of_(u);
    t.callsWeek += week.calls; t.dialsWeek += week.dials;
    const td = todayBy.get(K(u.team) + '|' + K(u.name)) || { calls: 0, dials: 0 };
    t.callsToday += td.calls; t.dialsToday += td.dials;
    /* A team's OLD-REGISTRATIONS line (handbook Part 215: calls made under registrations with no staff ID, kept on one unnamed line a team) is work, so it is in the
       team's figures above; it is not a person, so it is not counted as an officer and never named among the officers with no call. */
    if (u.old) continue;
    t.officers++; officers++;
    if (!td.calls) { t.none++; officersNone++; noOne.push(clean(u.name) + ' (' + t.name + ')'); }
  }
  const rows = [...T.values()];
  if (!rows.length) return ['CALLS BY TEAM: no registered officer is in this person\'s teams, so there is nothing to report.'];
  const byToday = [...rows].sort((a, b) => a.callsToday - b.callsToday || a.dialsToday - b.dialsToday || a.name.localeCompare(b.name));
  const word = talked ? 'call' : 'dial';
  const figure = (calls, dials) => (talked ? pair(calls, dials) : String(dials));
  const zero = byToday.filter(r => r.callsToday === 0), zeroWeek = rows.filter(r => r.callsWeek === 0).sort((a, b) => a.name.localeCompare(b.name));
  const L = [];
  L.push('CALLS BY TEAM, today (' + today + ') and this week so far (' + mon + ' to ' + today + '). '
    + (talked ? 'As on the Call Reports screen and the phone\'s Report, a call is a customer talked to (a portfolio number spoken to for longer than the minimum seconds, once a day) and "Majaribio" are all dials to portfolio numbers. Figures are calls/majaribio. '
      : 'Who was talked to cannot be counted yet (the database is behind the rule), so these figures are majaribio, all dials to portfolio numbers. ')
    + 'They reach the system when an officer\'s phone syncs, so a team can read 0 early in the day or when its officers have not opened the app.');
  L.push('Teams in view: ' + rows.length + '; registered active officers: ' + officers + '; officers with no ' + word + ' today: ' + officersNone + '.');
  L.push('Teams with NO ' + word + ' today: ' + (zero.length ? zero.length + ': ' + zero.slice(0, SHOW_ZERO).map(r => r.name + ' (' + r.officers + ' officers)').join(', ') + (zero.length > SHOW_ZERO ? ', and ' + (zero.length - SHOW_ZERO) + ' more' : '') : 'none') + '.');
  if (rows.length <= SHOW_ALL_UP_TO) L.push('Every team, today, lowest first: ' + byToday.map(r => r.name + ' ' + figure(r.callsToday, r.dialsToday)).join(', ') + '.');
  else {
    L.push('Lowest ' + SHOW_LOW + ' teams today: ' + byToday.slice(0, SHOW_LOW).map(r => r.name + ' ' + figure(r.callsToday, r.dialsToday)).join(', ') + '.');
    L.push('Highest ' + SHOW_HIGH + ' teams today: ' + byToday.slice(-SHOW_HIGH).reverse().map(r => r.name + ' ' + figure(r.callsToday, r.dialsToday)).join(', ') + '.');
  }
  const byWeek = [...rows].sort((a, b) => a.callsWeek - b.callsWeek || a.dialsWeek - b.dialsWeek || a.name.localeCompare(b.name));
  L.push('This week: teams with NO ' + word + ' all week: ' + (zeroWeek.length ? zeroWeek.length + ': ' + zeroWeek.slice(0, SHOW_ZERO).map(r => r.name).join(', ') : 'none') + '; lowest ' + Math.min(SHOW_HIGH + 2, rows.length) + ' teams: '
    + byWeek.slice(0, SHOW_HIGH + 2).map(r => r.name + ' ' + figure(r.callsWeek, r.dialsWeek)).join(', ') + '.');
  if (noOne.length) L.push('Officers with no ' + word + ' today' + (noOne.length > SHOW_NAMES ? ' (first ' + SHOW_NAMES + ' of ' + noOne.length + ')' : '') + ': ' + noOne.slice(0, SHOW_NAMES).join(', ') + '.');
  return L;
}

/** LAST FULL WEEK'S RESULTS BY TEAM, from the performance record the weekly report keeps (as the helper's own "behind" test reads it). */
async function readStanding(db, teams, nowMs, fmt) {
  const week = addDaysKey(weekMondayKey(nowMs), -7);
  const names = teams && teams.length ? fmt.names(teams) : null;
  // A person's teams go to the database as a list; a very long one (a collection officer holds thirty-odd, a few can hold a hundred) is read whole (the
  // record is one row for each team and measure of one week: a few hundred small rows) and cut to the person's teams here, before anything is said.
  const inList = !!names && names.length <= 100;
  const { data, error } = await (() => {
    let q = db.from('performance_records').select('metric, name, value, basis').eq('period', 'week').eq('period_start', week).eq('scope', 'team');
    if (inList) q = q.in('name', names);
    return q;
  })();
  if (error) throw new Error('performance record: ' + (error.message || 'refused'));
  const mine = names && !inList ? new Set(names.map(K)) : null;
  const T = new Map();
  for (const r of data || []) {
    const k = K(r.name); if (!k) continue;
    if (mine && !mine.has(k)) continue;
    const t = T.get(k) || { name: clean(r.name), m: {} };
    const x = t.m[String(r.metric)] || (t.m[String(r.metric)] = { value: 0, basis: 0 });
    x.value += Number(r.value) || 0; x.basis += Number(r.basis) || 0;
    T.set(k, t);
  }
  const pct = (t, m) => (t.m[m] && t.m[m].basis > 0 ? wholePct((t.m[m].value / t.m[m].basis) * 100) : null);
  const rows = [...T.values()].map(t => ({ name: t.name, sales: pct(t, 'sales'), col: pct(t, 'collection'), rec: pct(t, 'recovery') }));
  const std = fmt.std;
  if (!rows.length) return ['STANDING, last full week (week of ' + week + '): no weekly record is kept for this person\'s teams (the weekly report was not opened for that week), so there is nothing to rank.'];
  const low = (key, n) => rows.filter(r => r[key] != null).sort((a, b) => a[key] - b[key] || a.name.localeCompare(b.name)).slice(0, n);
  const show = (key, n) => { const l = low(key, n); return l.length ? l.map(r => r.name + ' ' + r[key] + '%').join(', ') : 'not known'; };
  const short = rows.filter(r => (r.sales != null && r.sales < std.sales) && (r.col != null && r.col < std.col) && (r.rec != null && r.rec < std.rec)).map(r => r.name).sort();
  const L = [];
  L.push('STANDING, last full week (week of ' + week + '), by team, whole % of target. Company targets: sales ' + std.sales + '%, collection ' + std.col + '%, recovery ' + std.rec + '%.');
  L.push('Teams with a record: ' + rows.length + (teams && teams.length && rows.length < teams.length ? ' of ' + teams.length + ' (no record for the others: the weekly report was not opened for them that week)' : '') + '.');
  L.push('Lowest sales: ' + show('sales', SHOW_LOW) + '. Lowest collection: ' + show('col', SHOW_LOW) + '. Lowest recovery: ' + show('rec', SHOW_LOW) + '.');
  L.push('Teams below target on all three' + (short.length > SHOW_ZERO ? ' (first ' + SHOW_ZERO + ' of ' + short.length + ')' : '') + ': ' + (short.length ? short.slice(0, SHOW_ZERO).join(', ') : 'none') + '.');
  return L;
}


/** THIS WEEK'S AND TODAY'S FIGURES, from the dashboard (handbook Part 166). The portal's own door is asked AS THE PERSON (portalApi, with the user the access code resolved to), so the screens and the
    teams the person holds are exactly what comes back, and a person without the dashboard is refused by the door itself, not by a rule written again here. The answer is the dashboard's own, cached
    a minute by the door; only a few of its fields are kept, as lines. Never a customer, a phone number or a person's pay. */
const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
/** Percentages come from the dashboard already rounded to one decimal; null is "not measured", never a nought. */
const pc = v => (num(v) == null ? 'not measured' : (Math.round(v * 10) / 10) + '%');
const tzs = v => (num(v) == null ? 'not known' : 'TZS ' + (Math.round(v) || 0).toLocaleString('en-US'));   // (|| 0: a small negative rounds to -0, which prints as "-0")
const lwBit = v => (num(v) == null ? '' : ' (last week ' + pc(v) + ')');
/** AT MOST THIS MANY DASHBOARD READS AT ONCE, whatever the scopes: the dashboard is the heaviest answer the portal makes (some forty round trips cold), and a morning when many leaders ask in the same minute is
    queued here, not a pile of them on the database together. Readings of the same scope are one reading already (the kept answer is shared while it is made). */
export const PORTAL_READS_MAX = 3;
let portalRunning = 0, portalPeak = 0; const portalWaiting = [];
const portalSlot = () => new Promise(resolve => {
  const go = () => { portalRunning++; if (portalRunning > portalPeak) portalPeak = portalRunning; resolve(() => { portalRunning--; const next = portalWaiting.shift(); if (next) next(); }); };
  if (portalRunning < PORTAL_READS_MAX) go(); else portalWaiting.push(go);
});
export const peakPortalReadsForTests = () => portalPeak;
/* THE CURRENT WEEK ONLY: the lines of weekLines ("since Monday", "today's defaulter files") assume it, and the call below passes no week. If a week is ever passed through, the labels must say it (o.pastWeek is
   already in the answer) before the call changes: test/claudian-data.test.mjs pins the call as it is, so that whoever changes it meets this note (the second reader of Part 202). */
async function readWeek(db, teams, nowMs, fmt, subject) {
  const user = userOf(subject);
  if (!user) throw new Error('no portal person to ask the dashboard as');
  const release = await portalSlot();
  try { return weekLines(await portalApi(db, user, 'dashboardFull', {}, nowMs)); } finally { release(); }
}
/** THIS MONTH, from the month report (handbook Part 170), asked of the portal's own door as the person, like the dashboard: the screens and the teams the person holds are what comes back. Only the totals and
    the weeks of the month are kept as lines: the staff boards of the same answer (agents, leaders) are not, and nothing of a customer or a person's pay. */
async function readMonth(db, teams, nowMs, fmt, subject) {
  const user = userOf(subject);
  if (!user) throw new Error('no portal person to ask the month report as');
  const release = await portalSlot();
  try { return monthLines(await portalApi(db, user, 'monthReport', {}, nowMs)); } finally { release(); }
}
export function monthLines(m) {
  const o = m && typeof m === 'object' ? m : {};
  const t = o.totals && typeof o.totals === 'object' ? o.totals : {};
  const L = [];
  L.push('MONTH ' + clean(o.month) + ' (' + clean(o.monthStart) + ' to ' + clean(o.monthEnd) + '), as of ' + clean(o.asOfDate) + '. Sales % is the share of the monthly sales target, collection % is collected / expected and recovery % is recovered / uncollected; "not measured" means it could not be worked out yet. Today\'s recovery is complete only once the day\'s later defaulter file is in (about 20:00 East Africa time, Monday to Saturday).');
  if (o.recoveryRule === 'pairing') L.push('RECOVERY RULE: this book reads recovery by pairing each day\'s own two files (the latest-files rule is not installed here), so the recovery figures may differ from the dashboard\'s: say so when you give them.');
  if (o.ledgerReady === false) L.push('The month\'s collection and recovery are not worked out yet (the month ledger is not ready): say you cannot see them yet, never that they are nil.');
  L.push('MONTH SO FAR: sales ' + tzs(t.sales) + ' from ' + (num(t.loans) == null ? 'an unknown number of' : t.loans) + ' loans (' + pc(t.salesPct) + ' of the monthly target ' + tzs(t.monthTarget) + '); collection ' + tzs(t.collected) + ' of ' + tzs(t.expected)
    + ' expected (' + pc(t.colPct) + '); recovery ' + tzs(t.recovered) + ' of ' + tzs(t.uncollected) + ' uncollected (' + pc(t.recPct) + '); the three together ' + pc(t.perfPct) + (num(t.perfOn) != null && t.perfOn < 3 ? ' (of the ' + t.perfOn + ' measured)' : '') + '.');
  const rows = Array.isArray(o.rows) ? o.rows.filter(r => r && typeof r === 'object' && r.started !== false) : [];
  if (rows.length) L.push('WEEK BY WEEK: ' + rows.map(r => 'week ' + (num(r.week) == null ? '?' : r.week) + ' (' + clean(r.from) + ' to ' + clean(r.to) + '): sales ' + tzs(r.sales) + ' (' + pc(r.salesPct) + '), collection ' + pc(r.colPct) + ', recovery ' + pc(r.recPct)).join('; ') + '.');
  // THE TEAMS, from the month report's own team board (the GM's good-and-bad board: each team's weeks and the average of the weeks measured): the same answer, no read added. Without it a question
  // about the month's lowest team would find nothing, now that a question about the month alone no longer reads the dashboard.
  const tt = o.teamTrend && typeof o.teamTrend === 'object' ? o.teamTrend : null;
  const board = k => (tt && Array.isArray(tt[k]) ? tt[k].filter(r => r && typeof r === 'object' && r.team) : []);
  const sb = board('sales'), cb = board('collection'), rb = board('recovery');
  if (sb.length || cb.length || rb.length) L.push('TEAMS (' + Math.max(sb.length, cb.length, rb.length) + '), each one\'s average over the weeks of this month measured so far: ' + rankLines(sb, 'avg', 'sales (each week against the weekly sales target)', 5, 2)
    + ' ' + rankLines(cb, 'avg', 'collection', 5, 2) + ' ' + rankLines(rb, 'avg', 'recovery', 5, 2));
  return L;
}
/** The lowest and the highest of one measure over a list of teams: all of them, lowest first, when they are few; else the lowest nLow and the highest nHigh. The teams with no figure are said, and so is how many share
    the lowest and the highest value (twenty teams at 0% make the "lowest five" only the first five by name). One function for the week's and the month's team lines. Pure. */
function rankLines(rows, key, label, nLow, nHigh, o = {}) {
  // `o.worst: 'high'` puts the HIGHEST first (arrears: the end a person asks about is the top); `o.show` says one row and `o.fmt` a value in a tie note (a percentage unless said). With no option the words are exactly what they were.
  const desc = o.worst === 'high', show = o.show || (r => clean(r.team) + ' ' + pc(r[key])), say = o.fmt || pc;
  const list = rows.filter(r => num(r[key]) != null).sort((a, b) => (desc ? b[key] - a[key] : a[key] - b[key]) || String(a.team).localeCompare(String(b.team)));
  if (!list.length) return label + ': not measured for any team.';
  // The teams with no figure are said, and so is how many share the lowest and the highest value: with twenty teams at 0% the "lowest five" are only the first five by name, and the "highest"
  // can stand at the lowest value (found by the second reader, 26 Nov).
  const miss = rows.length - list.length, missNote = miss ? ' (' + miss + ' team' + (miss === 1 ? ' has' : 's have') + ' no figure)' : '';
  const first = desc ? 'highest' : 'lowest', last = desc ? 'lowest' : 'highest';
  if (list.length <= SHOW_ALL_UP_TO) return label + ', ' + first + ' first: ' + list.map(show).join(', ') + '.' + missNote;
  const v0 = list[0][key], v1 = list[list.length - 1][key];
  const at0 = list.filter(r => r[key] === v0).length, at1 = list.filter(r => r[key] === v1).length;
  if (v0 === v1) return label + ': all ' + list.length + ' measured teams are at ' + say(v0) + '.' + missNote;
  return label + ': ' + first + ' ' + nLow + ': ' + list.slice(0, nLow).map(show).join(', ') + (at0 > nLow ? ' (' + at0 + ' teams are at ' + say(v0) + ': these are the first ' + nLow + ' by name)' : '')
    + '; ' + last + ' ' + nHigh + ': ' + list.slice(-nHigh).reverse().map(show).join(', ') + (at1 > nHigh ? ' (' + at1 + ' teams are at ' + say(v1) + ')' : '') + '.' + missNote;
}
/** ONE TEAM IS ONE TEAM WHATEVER ITS SPELLING (the second reader of Part 202). The dashboard keys a team's row by the exact string, so the one team the registry spells in mixed case ('Tunduru') gets a second row
    'TUNDURU' for its abnormal payments (they are filed in capitals), and two registry rows 'KONGOWE' and 'KONGOWE ' are two rows. The columns that add up are added up, under the spelling that is not all capitals
    (the registry's own), else the first; the weekly target is the same for every team and is not added. The three older percentage lines are the dashboard's own rows and are as they were. Pure. */
function foldTeams(rows) {
  const by = new Map(), add = (a, b) => (num(a) == null ? num(b) : num(b) == null ? num(a) : a + b), caps = t => clean(t) === clean(t).toUpperCase();
  for (const r of rows) {
    const k = K(clean(r.team)), e = by.get(k);
    if (!e) { by.set(k, { team: r.team, sales: num(r.sales), mSalesTarget: num(r.mSalesTarget), curArrears: num(r.curArrears), initArrears: num(r.initArrears), defaulters: num(r.defaulters), abnormal: num(r.abnormal) }); continue; }
    for (const f of ['sales', 'curArrears', 'initArrears', 'defaulters', 'abnormal']) e[f] = add(e[f], r[f]);
    if (e.mSalesTarget == null) e.mSalesTarget = num(r.mSalesTarget);
    if (caps(e.team) && !caps(r.team)) e.team = r.team;
  }
  return [...by.values()];
}
/** THE REST OF THE DASHBOARD'S TEAM TABLE (handbook Part 202), from the SAME rows the three measures above are ranked from: no read is added, nothing is written. "Sales this month" above is the month's, so
    "which team sold least THIS WEEK" had no answer; this is the week's own column. And the arrears and the abnormal payments of each team, which the table carries and the first form of this digest left out.
    The morning is told the truth the DEFAULTERS line already tells: while the day's later defaulter file is not in, the arrears are THIS MORNING'S file's (the current ones are yesterday's). Pure. */
const SHOW_ABN = 6;
function teamTableLines(rows, o, laterOut) {
  rows = foldTeams(rows);
  const L = [];
  // One team's weekly sales target: the rows carry four weeks of it (mSalesTarget), the same for every team; else the answer's own total over the teams in view.
  const four = rows.map(r => num(r.mSalesTarget)).find(v => v != null && v > 0);
  const weekly = four != null ? four / 4 : (num(o.weeklyTarget) > 0 && num(o.teamCount) > 0 ? o.weeklyTarget / o.teamCount : null);
  const sales = rows.map(r => { const s = num(r.sales); return { team: r.team, sales: s, pct: s != null && weekly ? Math.round((s / weekly) * 1000) / 10 : null }; });
  if (sales.some(r => r.sales != null)) L.push(rankLines(sales, 'sales', 'SALES THIS WEEK BY TEAM (loans approved since Monday' + (weekly ? '; one team\'s weekly sales target is ' + tzs(weekly) : '') + ')', 5, 2,
    { show: r => clean(r.team) + ' ' + tzs(r.sales) + (r.pct != null ? ' (' + pc(r.pct) + ' of target)' : ''), fmt: tzs }));
  // Arrears: not when no defaulter file was uploaded today (the DEFAULTERS line says so); this morning's file's while the later one is not in.
  const key = laterOut ? 'initArrears' : 'curArrears';
  if (o.deckToday !== false && rows.some(r => num(r[key]) != null)) {
    const a = rows.map(r => ({ team: r.team, a: num(r[key]), n: laterOut ? null : num(r.defaulters) }));
    // the register can take a team's figure below zero on purpose (a payment typed in that is larger than the file shows), and a confirmed write-off can leave a count below zero: said neutrally, never as a debt of minus millions
    const note = a.some(r => r.a != null && r.a < 0) ? '; a figure below zero means the dashboard adjusted it by more than the file shows' : '';
    L.push(rankLines(a, 'a', laterOut ? 'ARREARS BY TEAM on this morning\'s defaulter file (the day\'s later file is not in yet, so this is not today\'s standing' + note + ')' : 'CURRENT ARREARS BY TEAM (the dashboard\'s arrears figure from today\'s defaulter files' + note + ')', 5, 2,
      { worst: 'high', show: r => clean(r.team) + ' ' + tzs(r.a) + (r.n != null && r.n >= 0 ? ' (' + r.n + ' customer' + (r.n === 1 ? '' : 's') + ')' : ''), fmt: tzs }));
  }
  // a team whose count is not in the row is not "a team with none": only the teams with a count are counted
  const ab = rows.map(r => ({ team: r.team, n: num(r.abnormal) })).filter(r => r.n != null);
  if (ab.length) {
    const has = ab.filter(r => r.n > 0).sort((x, y) => y.n - x.n || String(x.team).localeCompare(String(y.team))), none = ab.length - has.length;
    L.push('ABNORMAL PAYMENTS BY TEAM (flagged payments the system still holds: the same count as the dashboard\'s Abnormal card): ' + (has.length
      ? 'most first: ' + has.slice(0, SHOW_ABN).map(r => clean(r.team) + ' ' + r.n).join(', ') + (has.length > SHOW_ABN ? ', and ' + (has.length - SHOW_ABN) + ' more team' + (has.length - SHOW_ABN === 1 ? '' : 's') : '')
        + (none ? '; ' + none + ' of ' + ab.length + ' teams ' + (none === 1 ? 'has' : 'have') + ' none' : '') + '.'
      : 'no team has one.'));
  }
  return L;
}
/** The lines for the model from one dashboard answer: the week so far, today, the defaulters and, team by team, the lowest and highest of three measures. Pure. */
export function weekLines(d) {
  const o = d && typeof d === 'object' ? d : {};
  const perf = o.perf || {}, cards = o.cards || {};
  const L = [];
  const n = num(o.teamCount);
  L.push('DASHBOARD, week ' + clean(o.weekOf) + ' to ' + clean(o.weekEnd) + ', as of ' + clean(o.asOfDate) + (o.weekday ? ' (' + clean(o.weekday) + ')' : '') + (n != null ? ', ' + n + ' team' + (n === 1 ? '' : 's') + ' in view' : '')
    + (o.pastWeek ? ' (a finished week)' : '') + '. Sales % is the share of the weekly sales target, collection % is collected / expected and recovery % is recovered / uncollected; "not measured" means it could not be worked out yet.');
  L.push('THIS WEEK SO FAR: sales ' + pc(perf.salesPct) + lwBit(perf.lwSales) + ', collection ' + pc(perf.colPct) + lwBit(perf.lwCol) + ', recovery ' + pc(perf.recPct) + lwBit(perf.lwRec)
    + ', the three together ' + pc(perf.avgPct) + lwBit(perf.lwAvg) + '. Sales ' + tzs(cards.salesWeek) + ' from ' + (num(cards.salesLoans) == null ? 'an unknown number of' : cards.salesLoans)
    + ' loans. Loan applications this week: ' + (num(perf.appsCount) == null ? 'not known' : perf.appsCount) + (num(perf.appsAmount) ? ' (' + tzs(perf.appsAmount) + ')' : '')
    + (num(perf.appsPrevCount) == null ? '' : ', last week ' + perf.appsPrevCount) + '.');
  const today = clean(o.asOfDate);
  const at = list => (Array.isArray(list) ? list.find(x => x && String(x.date).slice(0, 10) === today) || null : null);
  const col = at(o.colTrend), rec = at(o.recTrend), sal = at(o.salesTrend);
  /* IS THE DAY'S LATER DEFAULTER FILE IN? The morning file stands alone from about 05:00 to about 20:00 (handbook Part 140): through those hours "recovered today" is nought and nobody has cleared, which is not a
     result and must never be said as one (the rule of CHAT.md #788: every screen that shows a day's recovery says the later file is not in). The dashboard's own answer says which it is:
     totals.recovery.latest.isToday is false while the latest day measured is an earlier day (found by the second reader, 26 Nov). Not said when the answer does not say (null: as before). */
  const rl = o.totals && o.totals.recovery && o.totals.recovery.latest && typeof o.totals.recovery.latest === 'object' ? o.totals.recovery.latest : null;
  /* WHEN THE ANSWER DOES NOT SAY (handbook Part 202, addendum 1): totals.recovery.latest is null whenever the standing totals could not be read (the pairing fallback: recovery_standing missing or timed out), and while no
     current file exists at all. The answer's rows for today's current file are then simply EMPTY and its figures for them are noughts, which is the morning's state and not a result. So when the dashboard is silent, the
     later file is out when the day's initial file has customers and the current file has none. (When it does say, it is believed, as before.) */
  const laterOut = o.deckToday !== false && (rl ? rl.isToday === false : (num(cards.defaultersInitial) > 0 && !(num(cards.defaulters) > 0)));
  const laterShort = 'the day\'s later defaulter file (about 20:00) is not in yet';
  const laterNote = laterShort + (rl && rl.date ? '; the latest day measured is ' + clean(rl.date) + ' with ' + tzs(rl.recovered) + ' recovered' : '');
  const t = [];
  t.push(col && col.uploaded ? 'collection expected ' + tzs(col.expected) + ', collected ' + tzs(col.collected) + ', uncollected ' + tzs(col.uncollected) + ' (' + pc(col.pct) + ')' : 'no collection sheet for today (a weekend, or not uploaded yet)');
  t.push(o.deckToday === false ? 'no defaulter file has been uploaded today, so today\'s recovery is not measured yet'
    : laterOut ? 'today\'s recovery is not measured yet: ' + laterNote
    : rec && rec.uploaded ? 'recovered ' + tzs(rec.recovered) + ' (' + pc(rec.pct) + ' of the uncollected it is measured against)' : 'recovery not measured yet');
  t.push(sal ? 'sales ' + tzs(sal.amount) + ' from ' + (num(sal.loans) == null ? 'an unknown number of' : sal.loans) + ' loans (' + pc(sal.pct) + ' of the day\'s target)' : 'no sales figure for today');
  L.push('TODAY (' + today + '): ' + t.join('; ') + '.');
  // YESTERDAY, from the same by-day cards of this week ("mauzo ya jana", "how much did we collect yesterday"): there is none on a Monday (the day before is last week's, which these cards do not hold)
  const yKey = /^\d{4}-\d{2}-\d{2}$/.test(today) ? addDaysKey(today, -1) : '';
  const atK = (list, k) => (k && Array.isArray(list) ? list.find(x => x && String(x.date).slice(0, 10) === k) || null : null);
  const yc = atK(o.colTrend, yKey), yr = atK(o.recTrend, yKey), ys = atK(o.salesTrend, yKey), y = [];
  if (yc && yc.uploaded) y.push('collection expected ' + tzs(yc.expected) + ', collected ' + tzs(yc.collected) + ', uncollected ' + tzs(yc.uncollected) + ' (' + pc(yc.pct) + ')');
  if (yr && yr.uploaded) y.push('recovered ' + tzs(yr.recovered) + ' (' + pc(yr.pct) + ')');
  if (ys) y.push('sales ' + tzs(ys.amount) + ' from ' + (num(ys.loans) == null ? 'an unknown number of' : ys.loans) + ' loans (' + pc(ys.pct) + ' of the day\'s target)');
  if (y.length) L.push('YESTERDAY (' + yKey + '): ' + y.join('; ') + '.');
  L.push(o.deckToday === false ? 'DEFAULTERS: no defaulter file has been uploaded today, so there are no figures for today.'
    : laterOut ? 'DEFAULTERS: this morning\'s file has ' + (num(cards.defaultersInitial) == null ? 'an unknown number of' : cards.defaultersInitial) + ' customers owing ' + tzs(cards.initArrears) + '; ' + laterShort
      + ', so who has paid or cleared today is not known. Abnormal payments flagged: ' + (num(cards.abnormal) == null ? 'not known' : cards.abnormal) + (num(cards.abnormalAmount) ? ' (' + tzs(cards.abnormalAmount) + ')' : '') + '.'
    : 'DEFAULTERS (today\'s files): ' + (num(cards.defaulters) == null ? 'not known' : cards.defaulters + ' customers owing ' + tzs(cards.curArrears))
      + (num(cards.defaultersInitial) == null ? '' : ' (this morning\'s file: ' + cards.defaultersInitial + ' customers, ' + tzs(cards.initArrears) + ')')
      + '; recovered today ' + tzs(cards.recovered) + '; cleared today ' + (num(cards.cleared) == null ? 'not known' : cards.cleared) + '. Abnormal payments flagged: '
      + (num(cards.abnormal) == null ? 'not known' : cards.abnormal) + (num(cards.abnormalAmount) ? ' (' + tzs(cards.abnormalAmount) + ')' : '') + '.');
  const rows = Array.isArray(o.teamPerf) ? o.teamPerf.filter(r => r && r.team) : [];
  if (rows.length) {
    const lowHigh = (key, label, nLow, nHigh) => rankLines(rows, key, label, nLow, nHigh);
    // a team's recovery of TODAY is nought for everybody until the later file is in: not a ranking (the week's, on a weekend, is not made of today alone)
    const recToday = laterOut && rows[0].recBasis !== 'week';
    L.push('TEAMS (' + rows.length + '): ' + lowHigh('collPctWeek', 'collection so far this week', 5, 2) + ' '
      + (recToday ? 'recovery today by team: not measured until the day\'s later file is in.' : lowHigh('tRecPct', 'recovery (of ' + (rows[0].recBasis === 'week' ? 'the week\'s' : 'today\'s') + ' uncollected)', 5, 2)) + ' ' + lowHigh('salesPct', 'sales this month (of the monthly target)', 5, 2));
    // this week's sales, the arrears and the abnormal payments of each team: the other columns of the same table (handbook Part 202)
    L.push(...teamTableLines(rows, o, laterOut));
  }
  /* THE DASHBOARD'S OTHER CARDS (handbook Part 168): the page draws every card to every holder of the dashboard, so the same people may be given the same figures, from the same answer: no read is added. */
  const WD = x => clean(x && x.weekday);
  L.push('EARLY COLLECTION this week (customers due the next working day, paid ahead of it): ' + pc(perf.ecolPct) + lwBit(perf.lwEcol) + '.');
  const et = o.edrTrendTotal && typeof o.edrTrendTotal === 'object' ? o.edrTrendTotal : null, ed = Array.isArray(o.edrTrend) ? o.edrTrend.filter(x => x && typeof x === 'object') : [];
  if (o.edrNote) L.push('EXPECTED DEFAULTERS RECOVERY: not measured now (the database did not answer for this card); say you cannot see it yet, never that it is nil.');
  else if (et) {
    const td = ed.find(x => String(x.date).slice(0, 10) === today), days = ed.filter(x => x.uploaded && num(x.pct) != null).map(x => WD(x) + ' ' + pc(x.pct)).join(', ');
    L.push('EXPECTED DEFAULTERS RECOVERY (the customers whose cycle day each day is, from that day\'s initial file; recovered = initial less current): this week ' + tzs(et.recovered) + ' recovered of ' + tzs(et.initial)
      + ' on those days\' initial files (' + pc(et.pct) + (num(et.lwEdr) == null ? '' : ', last week ' + pc(et.lwEdr)) + ')'
      + (td ? '; today ' + (td.uploaded ? tzs(td.recovered) + ' of ' + tzs(td.initial) + ' (' + pc(td.pct) + ')' : 'has no file yet') : '') + (days ? '; by day: ' + days : '') + '.');
  }
  const lg = o.legal && typeof o.legal === 'object' ? o.legal : null;
  if (lg) {
    const nOn = lg.on !== false && num(lg.owed) != null, ph = lg.phone && lg.phone.on === true ? lg.phone : null, gt = lg.grand && lg.grand.on === true && lg.grand.total ? lg.grand.total : null;
    const s = [];
    s.push(nOn ? 'by demand notice: ' + (num(lg.customers) == null ? 'an unknown number of' : lg.customers) + ' customers served, ' + tzs(lg.owed) + ' owed at their latest notice, ' + tzs(lg.recovered) + ' recovered this week (' + pc(lg.pct) + '), ' + tzs(lg.tRecovered) + ' today'
      : 'by demand notice: not measured (the recovery ledger is not there)');
    // A lawyer reads her OWN calls (handbook Part 195): the model is told they are hers, so that it never says "the legal officers recovered".
    s.push(ph ? 'by phone (customers at D.C 2 and above that ' + (ph.own ? 'YOU spoke to yourself, any team; one another lawyer spoke to for longer is theirs' : 'a legal officer spoke to') + '): ' + tzs(ph.recovered) + ' recovered this week of ' + tzs(ph.owed) + ' (' + pc(ph.pct) + '), ' + tzs(ph.tRecovered) + ' today' + (num(ph.waiting) ? '; today\'s customers wait for the day\'s later file' : '')
      : 'by phone: not measured now');
    if (gt) s.push('together (a customer served a notice and phoned counts once, under notices): ' + tzs(gt.recovered) + ' recovered this week of ' + tzs(gt.owed) + ' (' + pc(gt.pct) + '), ' + tzs(gt.tRecovered) + ' today');
    L.push('LEGAL RECOVERY this week, the Legal tab\'s own cards: ' + s.join('; ') + '.');
  }
  const ap = Array.isArray(o.appsTrend) ? o.appsTrend.filter(x => x && typeof x === 'object' && num(x.apps) != null) : [];
  if (ap.length) {
    const sum = k => ap.reduce((t, x) => t + (num(x[k]) || 0), 0);
    L.push('LOAN APPLICATIONS BY DAY this week (U still waiting to be assigned, A assigned): ' + ap.map(x => WD(x) + ' ' + x.apps + ' (U ' + (num(x.unassigned) || 0) + ', A ' + (num(x.assigned) || 0) + ')').join(', ') + '; in all ' + sum('unassigned') + ' waiting and ' + sum('assigned') + ' assigned.');
  }
  return L;
}

/** A PHONE PERSON'S OWN CALLS, today and this week: the report of their own team (the Ripoti report, so one definition of a call), cut to their own row and nobody else's. */
async function readMine(db, teams, nowMs, fmt, subject) {
  const cu = subject && subject.cu;
  if (!cu || !String(cu.team || '').trim()) return ['YOUR CALLS: this phone is not registered to a team, so there is nothing to report.'];
  const today = todayKey(nowMs), mon = weekMondayKey(nowMs);
  /* WHOSE LINE IS MINE (handbook Part 215). Since 12 Dec 2026 the report names an officer as HR's registry names them, which need not be the spelling this handset's
     registration still carries, so the person's line is found by WHO THEY ARE: the report is asked how it names this one registration (rep.who; the fifth
     argument is the server's own, never a browser's). A handset still on an old registration (no staff ID) has no line of its own: its calls are on its team's
     unnamed old-registrations line with other people's, so NO figure is given and the person is told what to do. */
  const rep = await reportCoreForPortal(db, { teams: [cu.team] }, { from: mon, to: today }, nowMs, { whoUid: cu.user_id });
  if (rep.who && rep.who.old) return [OLD_REG_MINE];
  return mineLines(rep, (rep.who && rep.who.name) || cu.name, today, mon);
}
export const OLD_REG_MINE = 'YOUR CALLS: this phone is on a registration that has not signed in with a staff ID, so the report keeps no line under this person\'s own name '
  + 'and their own figures cannot be given. Say that, and that the figures appear once they sign in again in HOPE Calls with the team code and their staff ID; '
  + 'if that sign-in is refused, HR has to correct their phone number or staff ID in the staff registry.';
const mmss = secs => { const s = Math.max(0, Math.round(Number(secs) || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
/** The lines for the model from a Calls report: the one person's row of it. Pure. */
export function mineLines(rep, name, today, mon) {
  const me = K(name);
  const users = rep && Array.isArray(rep.users) ? rep.users : [], byDay = rep && Array.isArray(rep.byDay) ? rep.byDay : [];
  // The report names an officer by the name typed at registration, and two officers of one team can type the same one: their calls cannot be told apart from the report's rows, and adding them up
  // (today) or taking the first (the week) gave BOTH the wrong figure, with a teammate's calls in it (found by the second reader, 26 Nov). Then no figure is given, and the person is told why.
  const same = users.filter(x => K(x.name) === me);
  if (same.length > 1) return ['YOUR CALLS: two officers of your team are registered under the name ' + clean(name) + ', so your calls cannot be told apart from theirs: say you cannot give your own figures until the PMO gives one of the two a different name.'];
  const u = same[0] || null;
  const day = byDay.filter(r => K(r.officer) === me && String(r.day).slice(0, 10) === today);
  const sum = k => day.reduce((s, r) => s + (Number(r[k]) || 0), 0);
  const calls = sum('calls'), pf = sum('pf'), dur = sum('dur');
  const L = [];
  L.push('YOUR CALLS (' + clean(name) + '), today ' + today + ': ' + calls + ' call' + (calls === 1 ? '' : 's') + ' (numbers rung), ' + pf + ' of them portfolio (to customers of your teams), portfolio talk time ' + mmss(dur) + '.');
  if (u) {
    const reached = num(u.connected) == null ? 'reached: not known' : 'reached ' + u.connected + ' of ' + u.calls + ' numbers';
    L.push('THIS WEEK (' + mon + ' to ' + today + '): ' + (Number(u.calls) || 0) + ' calls, ' + (Number(u.portfolio) || 0) + ' portfolio, on ' + (Number(u.days) || 0) + ' day' + (Number(u.days) === 1 ? '' : 's') + '; portfolio talk time ' + mmss(u.duration) + '; ' + reached + '.');
  } else L.push('THIS WEEK (' + mon + ' to ' + today + '): no calls recorded for you yet.');
  /* RIPOTI'S COUNT (handbook Part 186). Since 1 Dec 2026 the phone's Ripoti counts a call as a customer talked to ("no of calls should be no of dinstict customers someone
     talked too - then majaribio carry all portifolio dials", the owner). The person's leader reads THOSE figures, so the helper is given them too, from the same report, and
     says which count is which: never two different numbers under the one word "calls". Not known (the database behind the reached rule) is said, never a nought. */
  const rk = !(rep && rep.reachKnown === false);
  const said = v => (num(v) != null ? String(v) : 'not known');
  const talked = v => (rk ? said(v) : 'not known');
  const ofDay = k => (day.length ? (day.some(r => num(r[k]) == null) ? null : sum(k)) : 0);
  L.push('BY THE PHONE REPORT\'S COUNT (the report your leader reads on the phone: a call is a customer talked to = a portfolio number spoken to for longer than the minimum seconds, once a day; '
    + '"Majaribio" are all dials to portfolio numbers): today customers talked to ' + talked(ofDay('pfCalls')) + ', portfolio dials ' + said(ofDay('pfDials'))
    + (u ? '; this week customers talked to ' + talked(u.pfCalls) + ', portfolio dials ' + said(u.pfDials) : '') + '.');
  L.push('Calls reach the system when your phone syncs, so a figure can be low until it has.');
  return L;
}

/* ---------- THE DESKS, THIS MONTH (handbook Part 203): the advance desk and the leave desk ---------- */
/** A figure of money or of days is given only when this many PEOPLE stand behind it, and a zone is named only then too: one person's requests are one person's figure, the
    owner's privacy rule (handbook Part 203, addendum 1). Counts are given as they are. */
const DESK_MIN = 3;
const reqWord = n => n + ' request' + (n === 1 ? '' : 's');
const dayWord = n => n + ' day' + (n === 1 ? '' : 's');
/** THE PEOPLE behind a list of requests, for the three-people rule (handbook Part 205): two requests that share a staff ID, or a name spelt the same way (deskNameKey_), are one
    person (a registry can hold one man under two IDs: Part 105). Joined by union-find over the two keys. A request with neither key is ONE unknown person, however many there are. */
function peopleIn(rs) {
  const up = new Map(), root = x => { let y = x; while (up.get(y) !== y) y = up.get(y); return y; };
  for (const r of rs || []) {
    const keys = [r.pid ? 'i:' + r.pid : null, r.pname ? 'n:' + r.pname : null].filter(Boolean);
    if (!keys.length) keys.push('unknown');
    for (const k of keys) if (!up.has(k)) up.set(k, k);
    for (const k of keys.slice(1)) { const a = root(keys[0]), b = root(k); if (a !== b) up.set(a, b); }
  }
  return new Set([...up.keys()].map(root)).size;
}
/** The zones of a list of requests: the zones with DESK_MIN people or more, most first; the smaller zones are NOT named, their requests are a count in all with no figures. */
function deskZones_(rows, o) {
  if (!rows.length) return 'BY ZONE: ' + o.none + '.';
  const Z = new Map();
  for (const r of rows) { const z = K(r.zone) || '(no zone)'; if (!Z.has(z)) Z.set(z, []); Z.get(z).push(r); }
  const big = [...Z.entries()].filter(([, rs]) => peopleIn(rs) >= DESK_MIN).sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0]));
  const small = [...Z.values()].filter(rs => peopleIn(rs) < DESK_MIN).reduce((n, rs) => n + rs.length, 0);
  const SHOW = 12;
  let out = 'BY ZONE, ' + o.word + ', most first: ' + (big.length ? big.slice(0, SHOW).map(([z, rs]) => clean(z) + ' ' + reqWord(rs.length) + o.part(rs)).join('; ') : 'no zone has ' + DESK_MIN + ' people behind it');
  if (big.length > SHOW) out += '; and ' + (big.length - SHOW) + ' more zone' + (big.length - SHOW === 1 ? '' : 's');
  if (small) out += '; zones with fewer than ' + DESK_MIN + ' people: ' + reqWord(small) + ' in all, not named and no figures given';
  return out + '.';
}
/** THE ADVANCE DESK, THIS MONTH: from the advance report (a holder of the advance report: the whole book for finance and an admin, the desk's own rows for an approver) or from the
    advance desk's queue (an approver without the report), both asked lean (portal-core.js). Pure: `a` is the answer. No name, bank, phone, comment, code or one request is in a line. */
export function advanceLines(a) {
  if (!a || a.on === false) return ['ADVANCE REQUESTS: the advance table is not set up in this book yet, so there are no figures to give; say you cannot see them yet.'];
  const month = String(a.month || '');
  const items = Array.isArray(a.rows) ? a.rows : [...(a.pending || []), ...(a.recent || []), ...(a.closed || [])];
  const filed = items.filter(r => r.month === month);
  // WAITING is a request of this month that nobody has decided and that Finance has not closed; a pending one of a closed month cannot be decided, and is said apart.
  const waiting = filed.filter(r => K(r.approval) === 'PENDING' && !r.finalClosed), shut = filed.filter(r => K(r.approval) === 'PENDING' && r.finalClosed);
  const approved = filed.filter(r => K(r.approval) === 'APPROVED'), disapproved = filed.filter(r => K(r.approval) === 'DISAPPROVED');
  const expired = items.filter(r => K(r.approval) === 'EXPIRED');
  const mineThisMonth = items.filter(r => r.mine && r.decidedMonth === month);
  const total = rs => rs.reduce((s, r) => s + (num(r.amount) || 0), 0);
  const ms = a.monthState || {};
  const state = !ms.finalized ? 'open: new requests and decisions are open'
    : ms.closed ? 'finalized by finance: new requests and decisions are closed until it is reopened'
    : 'reopened by finance for now: decisions and new requests are open again';
  const L = [];
  L.push('ADVANCE REQUESTS, this month (' + clean(month) + '; the month is ' + state + '): filed this month ' + filed.length + ', of them approved ' + approved.length
    + ' and disapproved ' + disapproved.length + '; waiting for a decision now ' + waiting.length + '; closed by finance and not decided ' + shut.length
    + '; expired without a decision ' + expired.length + ' (any month).');
  const money = [];
  if (peopleIn(filed) >= DESK_MIN) money.push(tzs(total(filed)) + ' filed this month');
  if (peopleIn(approved) >= DESK_MIN) money.push(tzs(total(approved)) + ' approved, of those filed this month');
  if (peopleIn(waiting) >= DESK_MIN) money.push(tzs(total(waiting)) + ' waiting for a decision');
  if (money.length) L.push('Money: ' + money.join('; ') + '.');
  L.push(mineThisMonth.length ? 'You decided ' + reqWord(mineThisMonth.length) + ' in ' + clean(month) + ', whenever they were filed.' : 'You decided none in ' + clean(month) + '.');
  L.push(deskZones_(filed, { word: 'filed this month', none: 'no request was filed this month', part: rs => ' (approved ' + rs.filter(r => K(r.approval) === 'APPROVED').length
    + (peopleIn(rs) >= DESK_MIN ? ', ' + tzs(total(rs)) + ' filed' : '') + ')' }));
  return L;
}
/** THE LEAVE DESK: waiting now, decided this month and expired without a decision, from the leave queue asked lean (portal-core.js). Pure: `l` is the answer; `o.month` is this month. */
export function leaveLines(l, o = {}) {
  if (!l || l.on === false) return ['LEAVE REQUESTS: the leave table is not set up in this book yet, so there are no figures to give; say you cannot see them yet.'];
  const month = String(o.month || '');
  const pending = l.pending || [], recent = l.recent || [], expired = l.expired || [];
  const approved = recent.filter(r => K(r.approval) === 'APPROVED' && r.decidedMonth === month), disapproved = recent.filter(r => K(r.approval) === 'DISAPPROVED' && r.decidedMonth === month);
  const days = rs => rs.reduce((s, r) => s + (num(r.days) || 0), 0);
  const mineThisMonth = recent.filter(r => r.mine && r.decidedMonth === month);
  const L = [];
  L.push('LEAVE REQUESTS on the leave desk (waiting now; decided in ' + clean(month) + '): waiting for a decision ' + pending.length + '; approved ' + approved.length
    + '; disapproved ' + disapproved.length + '; expired without a decision (their start date has passed, any month) ' + expired.length + '.');
  const days_ = [];
  if (peopleIn(pending) >= DESK_MIN) days_.push(dayWord(days(pending)) + ' waiting');
  if (peopleIn(approved) >= DESK_MIN) days_.push(dayWord(days(approved)) + ' approved this month');
  if (days_.length) L.push('Days: ' + days_.join('; ') + '.');
  L.push(mineThisMonth.length ? 'You decided ' + reqWord(mineThisMonth.length) + ' this month.' : 'You decided none this month.');
  L.push(deskZones_(pending, { word: 'waiting', none: 'no request is waiting on the leave desk', part: rs => ' (' + dayWord(days(rs)) + ')' }));
  return L;
}
/** The first day of last month, less one: the window the advance report reads (UTC days; the months are East Africa's, and the report classes each request by its own East Africa month). */
const windowFrom_ = nowMs => { const first = todayKey(nowMs).slice(0, 7) + '-01'; const prevLast = addDaysKey(first, -1); return addDaysKey(prevLast.slice(0, 7) + '-01', -1); };
/** THE ADVANCE DESK, asked of the portal's own door as the person: the report (a holder of the advance report, or an admin or a view-only code, which read the whole book as the
    screen does) or the advance desk's queue (an approver without the report). The door's gates and scope decide; the answer is asked LEAN, so no person's name comes back. */
async function readAdvance(db, teams, nowMs, fmt, subject) {
  const user = userOf(subject);
  if (!user) throw new Error('no portal person to ask the advance desk as');
  const release = await portalSlot();
  try {
    const report = !!subject.allTabs || (user.tabs || []).includes('advrep');
    return advanceLines(report
      ? await portalApi(db, user, 'advReport', { from: windowFrom_(nowMs), to: todayKey(nowMs), approval: 'ALL', lean: true }, nowMs)
      : await portalApi(db, user, 'advQueue', { lean: true }, nowMs));
  } finally { release(); }
}
/** THE LEAVE DESK, asked of the portal's own door as the person and LEAN, as the advance desk is. */
async function readLeave(db, teams, nowMs, fmt, subject) {
  const user = userOf(subject);
  if (!user) throw new Error('no portal person to ask the leave desk as');
  const release = await portalSlot();
  try { return leaveLines(await portalApi(db, user, 'leaveQueue', { lean: true }, nowMs), { month: todayKey(nowMs).slice(0, 7) }); } finally { release(); }
}

/** THE PHONE'S OWN TOP BAR (handbook Part 350): the figures at the top of this person's HOPE Calls, worked out by the top bar's own function (same scope, same cache and queue). Figures of
    the person's teams and nothing else: no name, number or customer. A dashboard is the heaviest answer there is, so it waits its turn like the portal's (portalSlot). */
async function readStrip(db, teams, nowMs, fmt, subject) {
  const cu = subject && subject.cu;
  if (!cu) throw new Error('no phone to read the top bar for');
  return oneStripAtATime(async () => {
    const release = await portalSlot();
    try { return stripLines(await topStripFor(db, cu, nowMs)); } finally { release(); }
  });
}
/* ONE TOP BAR AT A TIME FOR THE HELPER. The phones' own bar has three places at the database (call-core, SUMMARY_MAX_INFLIGHT) and the helper never holds more than one of them, so a run
   of questions about money cannot make a phone's bar wait behind the helper (CLAUDE.md section 1). The ones waiting take no dashboard place while they wait. */
let stripTurn = Promise.resolve(), stripRunning = 0, stripPeak = 0;
function oneStripAtATime(read) {
  const run = stripTurn.then(async () => { stripRunning++; if (stripRunning > stripPeak) stripPeak = stripRunning; try { return await read(); } finally { stripRunning--; } });
  stripTurn = run.catch(() => {});
  return run;
}
export const peakStripReadsForTests = () => stripPeak;
/** The lines for the model from the top bar's answer. Whole percentages, as the bar prints them. Pure. */
export function stripLines(d) {
  if (!d || !d.ok) return ['TOP BAR: the figures could not be read now; say you cannot see them now.'];
  const p = x => (x && x.pct != null && isFinite(x.pct) ? Math.round(100 * x.pct) + '%' : 'not measured');
  const of_ = x => (x && x.den > 0 ? ' (' + tzs(x.num) + ' of ' + tzs(x.den) + ')' : '');
  const day = x => (x && x.isToday === false ? ' (deck of ' + clean(x.date) + ', not today\'s)' : '');
  const L = ['TOP BAR, the figures at the top of this person\'s HOPE Calls, for their teams (the team\'s figures, not the person\'s own), from the files uploaded so far'
    + (d.period === 'week' ? ' (a weekend: collection and recovery are Monday to Friday)' : '') + '.',
    'Col (' + (d.period === 'week' ? 'this week' : 'today') + ') ' + p(d.col) + of_(d.col) + '. Kesho (early collection, tomorrow\'s list) ' + p(d.kesho) + of_(d.kesho)
    + '. Wiki (collection this week to date) ' + p(d.weekCol) + of_(d.weekCol) + '.',
    'Sales (this month to date) ' + p(d.sales) + of_(d.sales) + '. Exp.Def recovery ' + (d.expdf && d.expdf.stage === 'morning' ? 'not measured yet (today\'s later file is not in)' : p(d.expdf) + of_(d.expdf))
    + '. Rec (recovery) ' + p(d.recovery) + of_(d.recovery) + '.'];
  const t = d.totalDef, r = d.recToday;
  const more = [];
  if (d.period === 'week' && r) more.push((r.isToday ? 'Recovered today ' : 'Recovered on ' + clean(r.day || r.date) + ' ') + tzs(r.num));
  if (t) more.push('T.Def (total default) ' + tzs(t.num) + ', ' + (Number(t.customers) || 0) + ' customers' + day(t));
  if (more.length) L.push(more.join('. ') + '.');
  return L;
}

const READ = { calls: readCalls, standing: readStanding, week: readWeek, month: readMonth, mine: readMine, strip: readStrip, advance: readAdvance, leave: readLeave };
/** How long a reading is kept: the calls and last week's results five minutes; the dashboard two (the door keeps its own answer a minute); a person's own calls one, because they are asking how they are doing NOW. */
const TTL = { calls: DATA_TTL_MS, standing: DATA_TTL_MS, week: 2 * 60 * 1000, month: 2 * 60 * 1000, mine: 60 * 1000, strip: 2 * 60 * 1000, advance: 30 * 1000, leave: 30 * 1000 };

/* ---------- the answer kept for five minutes, and the one in flight shared ---------- */
const kept = new Map();
export function resetClaudianDataForTests() { kept.clear(); portalRunning = 0; portalPeak = 0; portalWaiting.length = 0; stripTurn = Promise.resolve(); stripRunning = 0; stripPeak = 0; }
/** The key of a person's OWN calls: the OFFICER, never the handset. A handset is handed from officer to officer (the PMO re-registers it, a new officer signs in on it: handbook Part 167, addendum 1), and a reading
    keyed by the handset served the next officer the last one's name and calls for the minute it was kept (found by the second reader, 26 Nov). */
const ownKey = subject => { const cu = subject && subject.cu; return cu && cu.user_id ? 'U:' + String(cu.user_id) : 'P:' + String((subject && (subject.key || subject.name)) || ''); };
/** What the person may see NOW: their tabs, the admin's flag, their role and whether they are read-only. A desk or a person's own calls read under a scope the person no longer
    holds is not served from a reading kept before the change (handbook Part 203, addendum 1: a tab taken away within thirty seconds was still answered from the kept reading). */
const scopeSigOf = subject => { const u = userOf(subject) || subject || {}; const admin = !!((subject && subject.allTabs) || u.allTabs);
  return [...(u.tabs || [])].map(String).sort().join(',') + '|' + (admin ? 'A' : '') + '|' + String(u.role || '').toUpperCase() + '|' + (u.readOnly ? 'R' : '')
    + '|' + (Array.isArray(u.teams) ? [...u.teams].map(t => String(t).trim().toUpperCase()).sort().join(';') : 'ALL') + '|' + String(u.name || '').trim().toUpperCase(); };
/** One view for one set of teams: from the kept reading, or one being made, or a new one. `clock` only measures (how many seconds the reading took); it decides nothing. */
async function readOne(db, subject, id, nowMs, fmt, clock) {
  // a phone person's own calls need no teams (and are nobody else's: their reading is keyed by the person, never shared with a teammate)
  // the desks are read per PERSON, not per team: the door answers as the person (their roles, their codes' tabs and their desk), so two people with the same teams are not one reading
  const perPerson = id === 'mine' || id === 'strip' || id === 'advance' || id === 'leave';   // the top bar is read for the phone's own scope (its own cache is shared by scope)
  const teams = perPerson ? null : await teamsOf(db, subject, nowMs);
  if (Array.isArray(teams) && !teams.length) return { lines: ['No teams are in this person\'s scope, so there is nothing to report.'], teams, ms: 0 };
  /* The calls of a phone leader are read for the levels their Ripoti gives them, and a reading is shared only between people given the same levels: the allowance is in the key. The three
     reads it needs (the rule, the teams' positions, the administrator test) are the ones the phone's report keeps (a minute, a few seconds, shared while in flight): a leader's second question pays none. */
  const see = (id === 'calls' && subject && subject.source === 'call' && subject.cu) ? await ripotiSeeOf(db, subject.cu, nowMs) : null;
  const key = id + '|' + todayKey(nowMs) + '|' + (perPerson ? ownKey(subject) + '|' + scopeSigOf(subject) : scopeKey(teams)) + '|' + (id === 'standing' ? fmt.std.sales + '/' + fmt.std.col + '/' + fmt.std.rec : (see ? 'see:' + see.sig + ':' + see.selfUid : ''));
  const c = kept.get(key);
  // A finished reading is kept for the view's own time (TTL); one still being made is shared (twelve people asking in the same minute are one read), unless it has outlived the host's own sixty seconds: that one is dead.
  if (c && nowMs - c.at < (c.done ? c.ttl : DATA_STUCK_MS)) return c.done ? c.p.then(v => ({ ...v, kept: true })) : c.p;
  const t0 = clock();
  const p = Promise.resolve().then(() => READ[id](db, teams, nowMs, fmt, subject, see)).then(lines => ({ lines, teams, ms: clock() - t0 }));
  const e = { at: nowMs, p, done: false, ttl: TTL[id] || DATA_TTL_MS };
  kept.set(key, e);
  // a reading that failed is not kept: the next question tries again (and a dead one replaced by a newer reading is not taken out from under it)
  p.then(() => { e.done = true; }, () => { if (kept.get(key) === e) kept.delete(key); });
  if (kept.size > 400) for (const [k, v] of kept) if (nowMs - v.at >= DATA_TTL_MS) kept.delete(k);
  return p;
}

const secs = ms => (Math.max(0, Number(ms) || 0) / 1000).toFixed(1) + 's';

/** Reads the views a question needs, all together, within the budget. `fmt` carries what a view needs from the helper's settings: { std, names }.
    Answers { lines, notes }: the lines for the model, and what the chat log keeps, with the SECONDS each report took, so that the owner reads how long a report really is on the live book:
      "calls by team 5.1s"              a report made for this question (or one already being made, joined)
      "calls by team 5.1s kept"         a report kept from an earlier question (its own seconds)
      "calls by team (late) 15.0s"      not there when the budget ran out (the reading goes on and is kept for the next question)
      "calls by team (failed) 1.2s"     could not be read.
    The "(late)" and "(failed)" words are the ones the Hope Ai tab and its report look for (they colour such a note red); the seconds come after them. `clock` is for tests. */
export async function readViews(db, subject, ids, nowMs, fmt, budgetMs = DATA_BUDGET_MS, clock = Date.now) {
  const lines = [], notes = [];
  const results = await Promise.all(ids.map(async id => {
    let t;
    const s0 = clock();
    const late = new Promise(resolve => { t = setTimeout(() => resolve({ late: true }), budgetMs); });
    const r = await Promise.race([readOne(db, subject, id, nowMs, fmt, clock).then(v => ({ v }), e => ({ failed: e })), late]).finally(() => clearTimeout(t));
    return { ...r, waited: clock() - s0 };
  }));
  ids.forEach((id, i) => {
    const r = results[i];
    if (r.v) { lines.push(...r.v.lines); notes.push(LABEL[id] + ' ' + secs(r.v.ms) + (r.v.kept ? ' kept' : '')); }
    else if (r.late) { lines.push(LABEL[id].toUpperCase() + ': the report did not answer in time (it may still be loading); say you cannot see these figures yet and that trying again in a minute may work.'); notes.push(LABEL[id] + ' (late) ' + secs(r.waited)); }
    else { lines.push(LABEL[id].toUpperCase() + ': the report could not be read now; say you cannot see these figures now.'); notes.push(LABEL[id] + ' (failed) ' + secs(r.waited)); }
  });
  return { lines, notes };
}
