/* =====================================================================================
   CLAUDIAN-PMO -- the helper in the corner of HOPE PMO and HOPE Calls.

     "Please add an Ai floating bubble in both calls and system UI ... allow our system users to ask
      and get replied on anything while re- using my plan's token on the lowest Claude version so
      that not to drawn energy per questions requested, when limit reached we just give them through
      of working hard hints and advice to try ask later - were we set rules like, one can't update
      system or it's info from there, it's only there to help - determine user role so as to answer
      what they ask considering their responsibilities and privacy of the other depts data or
      company levels ... and all answers depend on the amount of teams / reports / data / navs the
      user is granted." ... "Name the Agent "Claudian-PMO" I baptist that with CLAUDE legacy within it"
      ... "Claudian-PMO must use short and clear answers not to drawn tokens, and must always
      emphasize portigolio calls and company targets to users who are behind. Remember we have it
      their on default lowest version and user can never switch to something like fable"
      ... "So CLAUDIAN-PMO should never behave like Ai ask if there is anything else someone needs
      to ask you know we protecting development tokens"       -- the owner, 25 Nov 2026 (handbook Part 155)

   WHAT IT IS, IN ONE PARAGRAPH. A person taps the bubble; if the agent is OFF in Settings they get
   a list of ready questions with their answers (claudian-faq.js: no model, no tokens); if it is ON
   they may also type a question, which goes to the cheapest Claude model there is, with the
   glossary at the front, a line about each screen THEY may open, the company's targets for each team and (when it
   is known) how their teams did last week, and comes back as two to four short sentences, with no
   closing offer and no question. Everything it says is logged for the owner's Hope Ai tab. It can
   change nothing: it has no tools, and nothing it writes is ever run.

   THE OWNER'S ORDERS, AS MECHANISM (a rule that rests on the model's good behaviour alone is a hope):
     * THE LOWEST MODEL, NEVER CHOSEN BY A USER -- CLAUDIAN_MODEL is a constant of this file. The
       request body is read for a question, a language and a thing to look at; no field of it can reach
       the model's name, its length, its temperature or its system text (test/claudian.test.mjs
       sends every such field and shows none moves).
     * SHORT, AND THEN STOP -- three layers, so that one failing is not the end of the rule: the
       instruction to the model; MAX_OUTPUT_TOKENS, a ceiling it cannot talk past; and cleanReply,
       which cuts a closing offer or question out of what came back whatever the model wrote.
       "hi", "thanks" and "asante" are answered here with a word and NO model call.
     * ONLY WHAT THE PERSON MAY SEE -- the person's screens (and for the phone app, their lists) are
       the only screens the model is told exist; it is never given a customer, a loan, a phone
       number, a staff record or another team's figure. Numbers of seven digits or more in a question
       are replaced before the model sees them AND before they are logged (maskNumbers): a loan
       number or a phone typed into a question never reaches Anthropic or the owner's tab.
     * READ-ONLY -- no tools are offered, no output is parsed into an action.
     * USERS WHO ARE BEHIND ARE TOLD, EVERY TIME -- `standing` reads how the person's teams did LAST
       FULL WEEK against the company's targets (a complete week, so a Monday morning is never
       "behind" for having had one day); a team short of any of the three it measures (sales %,
       collection %, recovery %: the weekly record keeps no more) is BEHIND, and the model is told
       to finish every answer to such a person with one sentence on portfolio calls and the targets.
       The owner's other targets (customers and amount sold a day, early collection, the recovery
       amount, calls a day) are quoted, never judged. Unknown standing is said to the model as
       unknown, never guessed (handbook Part 157).
     * LIMITS THAT SPEAK -- a person's questions a day (CLAUDIAN_USER_DAILY), everybody's (CLAUDIAN_ALL_DAILY),
       a gap of two seconds between questions, eight questions in flight at once, a request that is
       given 25 seconds; and whenever the provider says "too many", "credit", "overloaded" or does
       not answer, the person is given a "working hard, try later" line with advice that is useful
       meanwhile (call your lists, look at the targets), never an error.

   CLAUDIAN IS ITS OWN FUNCTION (api/claudian.js). It adds nothing to /api/upload or /api/call
   (CLAUDE.md section 1: those two never go down and never slow down), reads nothing of the call
   tables, and a slow answer from the provider holds only its own request.

   WITHOUT THE MIGRATION OR THE KEY IT STILL WORKS, SMALLER: no table (db/RUN-ME-090) = nothing is
   logged and the limits are held in the server's memory; no ANTHROPIC_API_KEY, or the switch OFF,
   or the SDK not installed = the FAQ list. Never a failed screen. The key is an environment
   variable of the host, read by the SDK from the environment: it is never in the repository, a
   settings row, a table or a chat.
   ===================================================================================== */
import crypto from 'node:crypto';
import { zoneAnswer, ZONE_ROLE_COLS } from './zone.js';
import { todayKey, weekMondayKey, addDaysKey } from './time.js';
import { registrySpellings } from './snapshots.js';
import { wholePct } from './recovery.js';
import { ADV_AMOUNTS_DEFAULT, ADV_AMOUNTS_ROLES_KEY, advAmountsFrom, advAmountsValid, advAmountsShow, advAmountsForRole } from './adv-amounts.js';
import { SYSTEM_PROMPT, GLOSSARY, CTX, TAB_NOTES, TAB_RIDES, CALL_NOTES, TARGETS_DEFAULT, SALES_TARGET_DEFAULT, tabWords, swNames } from './claudian-knowledge.js';
import { faqChoices, faqAnswer, faqLabel, contactsPhrase } from './claudian-faq.js';
import { faqMatch, concernHint } from './claudian-match.js';
import { pickCards, tabKeyScore, wordsOf as questionWords } from './claudian-cards.js';
import { viewsFor, readViews, resetClaudianDataForTests, rememberUser, figuresFor } from './claudian-data.js';
import { wantsPeople, wantsCode, wantsContact, namesAsked, peopleNamed, leadersOf, clashOf, contactsOf, CONTACT_KEYS } from './claudian-people.js';
import { fetchAll } from './supabase.js';
import { isLostRole } from './lost-phone.js';
import { isBikeView } from './call-core.js';

const K = s => String(s == null ? '' : s).trim().toUpperCase();

export const CLAUDIAN_NAME = 'Claudian-PMO';
/** THE MODEL: the lowest Claude there is (Claude Haiku 5.5), fixed HERE. Nothing a user sends can change it. */
export const CLAUDIAN_MODEL = 'claude-haiku-5-5';
export const SETTING_AI = 'CLAUDIAN_AI';
export const SETTING_USER_DAILY = 'CLAUDIAN_USER_DAILY';
export const SETTING_ALL_DAILY = 'CLAUDIAN_ALL_DAILY';
/** A row that switches the helper's READING OF REPORTS off (handbook Part 160): OFF, NO, FALSE or 0. Absent or anything else, it reads them. */
export const SETTING_DATA = 'CLAUDIAN_DATA';
export const DEFAULT_USER_DAILY = 20;
export const DEFAULT_ALL_DAILY = 2000;
export const MAX_QUESTION_CHARS = 400;
/** What a person is shown, at most: a sentence cut here is cut at the last whole one (cleanReply). 1,500 characters is what MAX_OUTPUT_TOKENS can write in Swahili. */
export const MAX_ANSWER_CHARS = 1500;
/** The ceiling on what the model may write (a ceiling, not a target: the prompt asks for about eighty words). It was 300 until two answers were cut off at it (handbook Part 174);
    an answer that still meets it is cut back to its last whole sentence (cleanReply) and the note on the chat says `max_tokens`. */
export const MAX_OUTPUT_TOKENS = 400;
/** How much of an answer the chat log keeps for the owner to read on the Hope Ai tab: the longest answer a person can be shown (MAX_ANSWER_CHARS) and the instruction that may follow it (PERMISSIONS_HINT). */
export const LOG_ANSWER_CHARS = 2000;
export const MAX_HISTORY_CHARS = 240;
export const MAX_NOTES = 8;
export const MIN_GAP_MS = 2000;
export const MAX_INFLIGHT = 8;
/** The most typed questions one person is answered WITHOUT the model (a ready answer, a greeting) in a day, counted in memory on this server so that counting costs no read: a ceiling against a
    script that floods the log the owner reads, never a limit a person doing their work will meet. The first question over it writes one row that says so; the rest write none. */
export const FREE_TYPED_DAILY = 300;
export const REQUEST_TIMEOUT_MS = 25000;
/** How long the person's own page waits for an answer before it gives up (TIMEOUT_MS in public/mod/claudian.js; a test holds the two equal). Everything the server does for ONE question has to fit
    inside it, the reports it waits for (DATA_BUDGET_MS, handbook Part 160) included, or the page gives up on an answer the server is still making. */
export const PAGE_PATIENCE_MS = 35000;
const MODEL_WAIT_FLOOR_MS = 10000;
/** How long the model is waited for when `elapsedMs` of the question have already gone on reading the person's reports and the rest: the usual allowance (the request's own limit and two seconds)
    less what has been used, never under ten seconds, and never so late that the page has given up before the answer reaches it (a second and a half is kept for that). The model answers in a few
    seconds; this only matters on the day it does not. The wait for the reports comes out of the model's time, not on top of it. */
export function modelWaitMs(elapsedMs) {
  return Math.max(MODEL_WAIT_FLOOR_MS, Math.min(REQUEST_TIMEOUT_MS + 2000, PAGE_PATIENCE_MS - 1500 - (Number(elapsedMs) || 0)));
}
export const STANDING_BUDGET_MS = 1500;
const CFG_TTL_MS = 20000, ROWS_TTL_MS = 60000, STANDING_TTL_MS = 600000;

/** The Settings rows that hold THE COMPANY'S TARGETS (handbook Part 157). The first three are the percentage targets every table already colours
    itself by (PCT_TARGET_KEYS in portal-core.js; a test holds the two lists equal, since this file may not import the portal's core); the four
    others are the owner's own numbers (TARGETS_DEFAULT in claudian-knowledge.js) and are read by nothing else. */
export const TARGET_PCT_KEYS = { ecol: 'TARGET_EARLY_COL_PCT', col: 'TARGET_COL_PCT', rec: 'TARGET_REC_PCT' };
export const TARGET_COUNT_KEYS = { salesCustomers: 'TARGET_SALES_CUSTOMERS_DAILY', salesAmount: 'TARGET_SALES_AMOUNT_DAILY', recAmount: 'TARGET_REC_AMOUNT', callsDay: 'TARGET_CALLS_DAILY' };
const SETTING_KEYS = [SETTING_AI, SETTING_USER_DAILY, SETTING_ALL_DAILY, SETTING_DATA, 'CALL_MIN_SECS', 'SALES_TARGET_WEEKLY', 'SALES_TARGET',
  ...Object.values(TARGET_PCT_KEYS), ...Object.values(TARGET_COUNT_KEYS), 'RECOVERY_TARGET_MONTHLY', 'ADVANCE_AMOUNTS', ADV_AMOUNTS_ROLES_KEY, CONTACT_KEYS.pmoData, CONTACT_KEYS.admin];
export const ADVANCE_AMOUNTS_DEFAULT = advAmountsShow(advAmountsValid(ADV_AMOUNTS_DEFAULT));

const langOf = l => (String(l || '').toLowerCase().startsWith('en') ? 'en' : 'sw');
const digitsInt = (v, dflt, lo, hi) => {
  const n = parseInt(String(v == null ? '' : v).replace(/[^0-9]/g, ''), 10);
  return (isNaN(n) || n < lo) ? dflt : Math.min(hi, n);
};
/** A percentage target as the Settings screen's own reader takes it (pctTargets in portal-core.js): "90", "90%", " 90 " and "90.5" are numbers,
    blank or words are not and the owner's number stands. */
const pctTarget = (v, dflt) => {
  const raw = String(v == null ? '' : v).replace(/[%\s,]/g, '');
  const n = raw === '' ? NaN : Number(raw);
  return isFinite(n) && n > 0 && n <= 1000 ? n : dflt;
};
const money = n => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const hash = s => crypto.createHash('sha256').update(String(s == null ? '' : s)).digest('hex').slice(0, 16);

/* ---------- the words that are fixed ---------- */
const FIXED = {
  offTopic: { sw: 'Naweza kusaidia mambo ya HOPE PMO tu.', en: 'I can only help with HOPE PMO matters.' },
  refused: { sw: 'Siwezi kujibu swali hilo.', en: 'I cannot answer that.' },
  empty: { sw: 'Andika swali.', en: 'Type a question.' },
  /** A typed question with the AI off that touches no ready answer: said plainly, with the way out (the ready questions, or other words). */
  noMatch: { sw: 'Sijapata jibu la swali hilo kati ya maswali ya kawaida. Chagua moja hapa chini, au liandike kwa maneno mengine.', en: 'No ready answer fits that question. Pick one below, or type it in other words.' },
  /** The same, for a typed question that asks for the person's own figure: a ready answer is a rule and cannot state a number (with the AI on, the reports can). */
  noFigure: { sw: 'Jibu la kawaida haliwezi kukupa namba zako mwenyewe. Chagua swali la kawaida hapa chini.', en: 'A ready answer cannot give a figure of yours. Pick a ready question below.' },
  slow: { sw: 'Subiri sekunde chache kabla ya swali lingine.', en: 'Wait a few seconds before the next question.' },
  /** WHEN THE RECORD AND THE PERSON DISAGREE (handbook Part 187): after the model has said what Teams & Staff holds, the system asks whether that is out of date and says whom to ask. {who} is the two
      names the owner types in Settings ("PMO Data (name) or the Admin (name)"). The words are fixed here and added by the system, never by the model: the one question is asked exactly once, and
      cleanReply (which cuts a closing question the model wrote) never sees it. */
  clash: { sw: 'Je, jina hilo kwenye Teams & Staff limepitwa na wakati? Ikiwa ndiyo, mwombe {who} alibadilishe.', en: 'Is that name on Teams & Staff out of date? If so, ask {who} to change it.' },
};
/** The sentence that follows an answer given to a person whose record disagrees with them (CLASH: claudian-people.js clashOf), in their language. */
export function clashNote(lang, contacts) {
  const l = langOf(lang);
  return FIXED.clash[l].replace('{who}', contactsPhrase(contacts)[l]);
}
/** "Working hard, try later": what a person is told when the helper cannot answer, with advice that is worth following meanwhile. Three
    wordings so that it does not read as a machine; chosen by the minute, never at random (a test can name the one it gets). */
const HARD = {
  sw: [
    'Claudian-PMO ana kazi nyingi sasa hivi. Jaribu tena baadaye kidogo. Wakati huo piga simu za portfolio kwa wateja wa orodha yako ya leo.',
    'Claudian-PMO amefikia kikomo chake cha sasa. Jaribu tena baadaye. Wakati huo angalia malengo ya kampuni kwenye Dashibodi na piga wateja wa orodha yako.',
    'Claudian-PMO anapumzika kidogo. Jaribu tena baadaye. Wakati huo fuatilia ahadi za kulipa za leo na piga simu za portfolio.',
  ],
  en: [
    'Claudian-PMO is working hard right now. Try again a little later. Meanwhile, make your portfolio calls to today\'s customers.',
    'Claudian-PMO has reached its limit for now. Try again later. Meanwhile, check the company targets on the Dashboard and call the customers on your list.',
    'Claudian-PMO is taking a short rest. Try again later. Meanwhile, follow up today\'s promises to pay and make your portfolio calls.',
  ],
};
export const hardHint = (lang, nowMs) => HARD[langOf(lang)][Math.floor((nowMs || Date.now()) / 60000) % 3];

/* ---------- what is not said to the model, or logged ---------- */
/** Seven digits or more in a row, and phone numbers written with spaces, dots or dashes, become "[namba]": loan numbers, REFs, phones, NIDA
    and account numbers never reach the provider or the log. A date such as 2026-11-25 is not a phone number and is left. */
export function maskNumbers(s) {
  let t = String(s == null ? '' : s);
  t = t.replace(/(?<!\d)\+?\d[\d ().-]{7,}\d(?!\d)/g, m => (/\d{4}-\d{1,2}-\d{1,2}/.test(m) || m.replace(/\D/g, '').length < 9 ? m : '[namba]'));
  return t.replace(/\d{7,}/g, '[namba]');
}
const squeeze = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
/** The most raw text the cleaning below is ever handed. Its regular expressions run over EVERYTHING they are given, so a question of several megabytes (only a script sends one) held the
    whole server process for up to 0.7 s and, from about 6 MB, threw a RangeError that became a 500 (the second reader of Part 163): the text is cut first, and cut again to the length asked for. */
export const MAX_RAW_CHARS = 4000;
/** Characters that are nothing to read but can split a number in two or hide it from the mask: the soft hyphen, zero-width spaces and joiners, direction marks, the word joiner and the byte-order
    mark. Built from escapes, because the file tool turns an escape typed in a regex into the invisible character itself. */
const INVISIBLE = new RegExp('[\\u00AD\\u200B-\\u200F\\u2060\\uFEFF]', 'g');
const ARABIC_DIGITS = new RegExp('[\\u0660-\\u0669\\u06F0-\\u06F9]', 'g');
/** Text as it is used and logged: cut, look-alike characters made plain (full-width digits become 0-9 by NFKC, Arabic-Indic digits are turned by hand, invisible characters go), blanks run
    together, numbers masked, at most `max` characters. A loan number written in full-width digits or with a zero-width space inside is a loan number: it is masked before it is matched, logged or sent. */
function plainText(t, max) {
  let x = typeof t === 'string' ? t.slice(0, MAX_RAW_CHARS) : '';
  x = x.normalize('NFKC').replace(INVISIBLE, '').replace(ARABIC_DIGITS, d => String(d.charCodeAt(0) & 15));
  return maskNumbers(squeeze(x)).slice(0, max);
}
/** A question as it is used and logged: text, blanks run together, numbers masked, at most MAX_QUESTION_CHARS. */
export function cleanQuestion(q) { return plainText(q, MAX_QUESTION_CHARS); }

/* ---------- the language a question is written in ---------- */
/** THE LANGUAGE OF THE QUESTION, READ OFF ITS OWN SMALL WORDS (the owner, 3 Dec 2026, handbook Part 200). The rule was always "answer in the language of the question", and it was left to the
    model to see which that is: an officer's "Nini maana ya assesment" (three Swahili words and one English term) was answered in English, with "Language: Swahili" in the context above it. So the
    question's language is worked out HERE, where it can be tested, and said on the question's own line (CTX.question).
    HOW. The small words of a sentence (what, how, the, of; nini, maana, ya, kwa, je) belong to one language and are not borrowed, where the nouns of the work are (target, team, report and
    assessment inside a Swahili question; rejesho, deni and Leo inside an English one): so only small words are counted, each once, and a Swahili verb that asks "how" by its ending
    (nifanyeje, namtafutaje) counts as one more. A language is named only when the other has NO small word in the question, or is behind by two or more: otherwise null, and everything is as it
    was (the panel's language in CONTEXT, and the model's own reading of the question). It reads nothing and costs a few set lookups. */
const SW_SMALL = new Set(('nini maana ya wa za la cha vya kwa na ni je vipi gani ngapi wapi lini nani kwanini mbona jinsi namna naomba nataka nipe nisaidie tafadhali yangu wangu zangu langu yetu '
  + 'wetu zetu yake wake zake hii hiyo hizi hizo huyu huyo hawa hao hapa hapo huu huo ile ule zile wale haya hayo hivi hivyo kwenye katika kuhusu kama ili au ama pia bado sasa tu sana kabisa tena '
  + 'zaidi kweli hasa lazima sijui sielewi siwezi sioni naweza nawezaje nifanye inamaanisha ndio ndiyo ndo hapana kila kuna hakuna iko ipo haipo mimi wewe yeye sisi kwamba lakini ila halafu kisha '
  + 'baada kabla baadaye baadae ipi yupi zipi upi hadi mpaka bila wala pamoja pekee yote wote zote yoyote zingine mengine wengine kwangu kwako kwetu kwn kwnn nn lkn vp wap '
  // the spellings a month of real questions used, verbs of the person's own doing and relative words, never borrowed into English (handbook Part 350)
  + 'ngap ninini walio yalio yaliyo nimepiga nimeshapiga nilipiga nilizopiga nilzopiga napate nipate nitaftie nitafutie azipigiki hazipigiki vumili kwaiyo').split(' '));
const EN_SMALL = new Set(('what whats how why when where who whom which is are was were do does did can could should would will shall the a an of to in on at for with by from my your our their his '
  + 'her its this that these those it i you they and or but not yes please mean means meaning explain tell show give about if have has had be been there any many much some').split(' '));
/** One Swahili small word with no English one names Swahili; English needs two (a Swahili sentence can carry one English small word inside a borrowed phrase, "NOT saved", and no small word of its own). */
const EN_ALONE_MIN = 2;
export function questionLang(q) {
  const sw = new Set(), en = new Set();
  for (const t of questionWords(q)) {
    if (SW_SMALL.has(t)) sw.add(t);
    else if (t.length >= 6 && t.endsWith('je')) sw.add('-je');
    else if (EN_SMALL.has(t)) en.add(t);
  }
  if (sw.size > en.size && (!en.size || sw.size - en.size >= 2)) return 'sw';
  if (en.size > sw.size && (sw.size ? en.size - sw.size >= 2 : en.size >= EN_ALONE_MIN)) return 'en';
  return null;
}

/* ---------- small talk: a word back, no model ---------- */
const GREET = /^(hi|hello|hey|habari|hujambo|mambo|vipi|niaje|poa|salaam|shikamoo|marahaba|kwema|good (morning|afternoon|evening)|asubuhi njema|habari za (asubuhi|mchana|jioni)|mambo vipi)$/i;
const THANKS = /^(thanks?|thank you|thanks a lot|thank you very much|(sawa,? )?(ah?sante( sana)?|shukrani|nashukuru|nime+lewa)|sawa|sawa sawa|ok|okay|poa sana|nimepata)$/i;
const BYE = /^(bye|goodbye|kwaheri|baadaye|tutaonana|good night|usiku mwema)$/i;
/** A message that is only a greeting, thanks or goodbye: answered with one word and NO model call. null for anything else. */
export function smallTalk(q, lang) {
  const t = squeeze(q).replace(/[!.?,;:)(]+$/g, '').replace(/^[!.?,;:)(]+/g, '').trim();
  if (!t || t.length > 40) return null;
  const sw = langOf(lang) === 'sw';
  if (THANKS.test(t)) return sw ? 'Karibu.' : 'You are welcome.';
  if (GREET.test(t)) return sw ? 'Habari.' : 'Hello.';
  if (BYE.test(t)) return sw ? 'Kwaheri.' : 'Goodbye.';
  return null;
}

/* ---------- what comes back: short, then stop ---------- */
const OFFER = new RegExp([
  '\\?\\s*$',
  '\\b(anything else|let me know|feel free|hope (this|that) helps|happy to help|glad to help|would you like|do you want|do you need|if you (need|have|want|would|like)|need (any )?(more|further|anything)|ask (me )?(again|more|another)|don\'?t hesitate|is there anything|can i help|i am here|i\'m here|just ask)\\b',
  '(naweza kukusaidia|ninaweza kukusaidia|unahitaji (kingine|msaada|zaidi)|ungependa|ungetaka|kama una (swali|maswali|hitaji|shida)|kama unahitaji|uliza tena|usisite|nijulishe|niambie|karibu tena|kuna kingine|nipo hapa|niko hapa|ni furaha yangu)',
].join('|'), 'i');
const OPENER = /^(habari|hujambo|hello|hi|hey|karibu|sure|certainly|of course|bila shaka|sawa)\s*[,!]\s*/i;
/** A part of an answer that holds a quotation mark: a drafted message (an SMS for a customer) is quoted, and the last sentence of a draft is never a closing offer, whatever words it holds
    ("Tafadhali nijulishe ukilipa" is a reminder, not an invitation to chat). */
const QUOTED = /["“”«»]/;
/** Where a sentence ends: a full stop, an exclamation or question mark or an ellipsis, then any closing quote or bracket. */
const SENTENCE_END = /[.!?…][)"”»'’\]]*$/;
/** An answer cut off by the token ceiling (or by the length ceiling), brought back to its last WHOLE sentence or line, so that nothing a person reads ends in the middle of a word or a thought
    (the owner, 29 Nov: "never cut off"; handbook Part 174). A text that already ends where a sentence ends is returned as it is; a last line that does not is dropped; one long sentence with
    no end in it is cut at its last comma or space and closed with a full stop. Never returns more than it was given, plus one full stop. */
export function wholeSentences(text) {
  const s = String(text == null ? '' : text).replace(/\s+$/, '');
  if (!s || SENTENCE_END.test(s)) return s;
  const lines = s.split('\n');
  while (lines.length > 1 && !SENTENCE_END.test(lines[lines.length - 1].trimEnd())) lines.pop();
  if (lines.length > 1) return lines.join('\n').trimEnd();
  const one = lines[0];
  const ends = [...one.matchAll(/[.!?…][)"”»'’\]]*(?=\s)/g)];
  if (ends.length) { const k = ends[ends.length - 1]; return one.slice(0, k.index + k[0].length); }
  const clause = Math.max(one.lastIndexOf(', '), one.lastIndexOf('; '));
  const space = one.lastIndexOf(' ');
  const base = clause > 20 ? one.slice(0, clause) : (space > 20 ? one.slice(0, space) : one);
  return base.replace(/[\s,;:—-]+$/, '') + '.';
}
/** What the model wrote, as plain short text: no greeting, no mark-up, and NO closing offer or question (the owner's order: it answers and
    stops). Only trailing sentences are cut, and the first sentence is always kept. `opts.truncated` says the model was stopped by the token ceiling: what
    it had written is then cut back to its last whole sentence (wholeSentences). */
export function cleanReply(text, opts) {
  let t = String(text == null ? '' : text).replace(/\r/g, '').trim();
  t = t.replace(/\*\*(.+?)\*\*/gs, '$1').replace(/__(.+?)__/gs, '$1').replace(/`+/g, '').replace(/^#{1,6}\s+/gm, '').replace(/^\s*[*-]\s+/gm, '• ');
  t = t.replace(OPENER, '').replace(/\n{3,}/g, '\n\n').trim();
  if (t) t = t.charAt(0).toUpperCase() + t.slice(1);
  // the sentences, from the end: a closing offer or question is dropped (never a quoted draft), the first sentence is always kept
  const parts = t.split(/(?<=[.!?])\s+|\n+/).map(x => x.trim()).filter(Boolean);
  while (parts.length > 1 && OFFER.test(parts[parts.length - 1]) && !QUOTED.test(parts[parts.length - 1])) parts.pop();
  const lastKept = parts[parts.length - 1] || '';
  const at = lastKept ? t.lastIndexOf(lastKept) : -1;
  let out = (at >= 0 ? t.slice(0, at + lastKept.length) : t).trim();
  if (opts && opts.truncated) out = wholeSentences(out);
  if (out.length > MAX_ANSWER_CHARS) {
    const cut = out.slice(0, MAX_ANSWER_CHARS - 1);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '), cut.lastIndexOf('\n'));
    out = wholeSentences(end > 120 ? cut.slice(0, end + 1) : cut).trim();
  }
  return out;
}

/* ---------- who is asking ---------- */
/** A person signed in to the portal. `key` is a one-way fingerprint of the access code (the code is a password: never logged, never stored). */
export function portalSubject(user) {
  const all = K(user.role) === 'ADMIN' || !!user.readOnly;
  // a tick for one part of the cars (Part 290) is the cars' screen to the helper: its cards and its note explain the screen, they hold no figure
  const tabs = (user.tabs || []).map(String);
  if (tabs.some(t => t.startsWith('fleet_')) && !tabs.includes('fleet')) tabs.push('fleet');
  const s = { source: 'portal', key: 'p:' + hash(user.code), name: user.name || '', role: user.role || '', teams: user.teams && user.teams.length ? user.teams : null,
    tabs, allTabs: all, leader: false, readOnly: !!user.readOnly };
  // The raw user (it holds the access code) is kept BESIDE the subject, never on it: the data views ask the portal's own door as this person (claudian-data.js, handbook Part 166).
  return rememberUser(s, user);
}
/** A registered handset (HOPE Calls): `cu` is its call_users row, `pseudo` the scope call-core works out for it. */
export function callSubject(cu, pseudo, device) {
  return { source: 'call', key: 'c:' + hash(device), name: (cu && cu.name) || '', role: (cu && cu.role) || '', teams: pseudo && pseudo.teams && pseudo.teams.length ? pseudo.teams : null,
    tabs: [], allTabs: false, leader: !!(cu && cu.is_leader), readOnly: false,
    // the call_users row: what the data views need to read a leader's teams as the code reads NOW (never logged: baseRow picks its own fields)
    cu: cu || null };
}

/* ---------- the settings it reads (one small read, kept twenty seconds; a write drops it) ---------- */
const cfgCache = new WeakMap();
export function noteClaudianSettingsWritten(db) { cfgCache.delete(db); }
export async function loadCfg(db, nowMs = Date.now()) {
  const hit = cfgCache.get(db);
  if (hit && nowMs - hit.at < CFG_TTL_MS) return hit.cfg;
  let rows = [];
  try { const { data } = await db.from('settings').select('key, value').in('key', SETTING_KEYS); rows = data || []; } catch (e) { rows = []; }
  const by = {};
  for (const r of rows) by[String(r.key)] = r.value;
  const target = digitsInt(by.SALES_TARGET_WEEKLY, digitsInt(by.SALES_TARGET, SALES_TARGET_DEFAULT, 1, 1e13), 1, 1e13);
  const T = TARGETS_DEFAULT;
  const targets = {
    salesPct: T.salesPct,
    salesCustomers: digitsInt(by[TARGET_COUNT_KEYS.salesCustomers], T.salesCustomers, 1, 1000000),
    salesAmount: digitsInt(by[TARGET_COUNT_KEYS.salesAmount], T.salesAmount, 1, 1e13),
    ecolPct: pctTarget(by[TARGET_PCT_KEYS.ecol], T.ecolPct),
    colPct: pctTarget(by[TARGET_PCT_KEYS.col], T.colPct),
    recPct: pctTarget(by[TARGET_PCT_KEYS.rec], T.recPct),
    recAmount: digitsInt(by[TARGET_COUNT_KEYS.recAmount], T.recAmount, 1, 1e13),
    callsDay: digitsInt(by[TARGET_COUNT_KEYS.callsDay], T.callsDay, 1, 1000000),
  };
  // What "behind" is measured against: the three figures the weekly record keeps (sales % of the weekly target, collection %, recovery %).
  const std = { sales: targets.salesPct, col: targets.colPct, rec: targets.recPct };
  const minSecs = digitsInt(by.CALL_MIN_SECS, 5, 0, 2000000000);
  // WHOM A PERSON IS SENT TO FOR A CODE: two first names the owner types in Settings (never in the repository), read with the rest in this one query
  const contacts = contactsOf(by);
  const phrase = contactsPhrase(contacts);
  const cfg = {
    on: /^(ON|YES|TRUE|1)$/i.test(String(by[SETTING_AI] == null ? '' : by[SETTING_AI]).trim()),
    data: !/^(OFF|NO|FALSE|0)$/i.test(String(by[SETTING_DATA] == null ? '' : by[SETTING_DATA]).trim()),
    userDaily: digitsInt(by[SETTING_USER_DAILY], DEFAULT_USER_DAILY, 1, 10000),
    allDaily: digitsInt(by[SETTING_ALL_DAILY], DEFAULT_ALL_DAILY, 1, 1000000),
    targets, std, target, minSecs, recTarget: digitsInt(by.RECOVERY_TARGET_MONTHLY, 0, 0, 1e13), contacts,
    // THE ADVANCE AMOUNTS ARE SET FOR EACH ROLE (handbook Part 206): the two settings as they are stored, read with the rest in this one query; varsFor reads a person's list off them.
    adv: { general: by.ADVANCE_AMOUNTS, roles: by[ADV_AMOUNTS_ROLES_KEY] },
    vars: { contactsSw: phrase.sw, contactsEn: phrase.en, minSecs: String(minSecs), salesCust: String(targets.salesCustomers), salesAmt: money(targets.salesAmount), ecolPct: String(targets.ecolPct),
      colPct: String(targets.colPct), recPct: String(targets.recPct), recAmt: money(targets.recAmount), callsDay: String(targets.callsDay),
      // {advAmountsGeneral}: the general list. {advAmounts} here is the general list too; varsFor makes it the asker's own role's list for an answer.
      advAmounts: advAmountsShow(advAmountsFrom(by.ADVANCE_AMOUNTS)), advAmountsGeneral: advAmountsShow(advAmountsFrom(by.ADVANCE_AMOUNTS)),
      // {advAmountsMineSw} / {advAmountsMineEn}: the clause of the "how do I ask" answer that says whose amounts the asker is offered; varsFor words it for the person.
      advAmountsMineSw: advMineSw(false, advAmountsShow(advAmountsFrom(by.ADVANCE_AMOUNTS)), ''), advAmountsMineEn: advMineEn(false, advAmountsShow(advAmountsFrom(by.ADVANCE_AMOUNTS)), '') },
  };
  cfgCache.set(db, { at: nowMs, cfg });
  return cfg;
}
/** THE FIGURES OF A READY ANSWER, FOR ONE PERSON (handbook Part 206). The advance amounts are set for each role, so {advAmounts} is the list of the asker's OWN role: its
    own list when one is saved for it, else the general list (advAmountsForRole, the one rule the request screen reads). {advAmountsGeneral} stays the general list. No
    read: the two settings are in the cfg this file already loads. */
export function varsFor(cfg, subject) {
  const adv = (cfg && cfg.adv) || {};
  const own = advAmountsShow(advAmountsForRole(adv.general, adv.roles, subject && subject.role).list);
  const general = advAmountsShow(advAmountsFrom(adv.general));
  /* AN ADMIN IS NOT OFFERED "THEIR ROLE'S" AMOUNTS (handbook Part 206, addendum 1). Whoever can open Settings is offered every name on the request screen, and the
     amounts they are offered are those of the role of the name they pick (advAmtRoleOf_ in portal-core.js: isAdminUser, which is this same test). The answer used to tell
     such a person "for your role they are ..." with the list saved for the ADMIN role (or the general list), which the request screen never offers them. */
  const picks = !!(subject && subject.source === 'portal' && (subject.tabs || []).includes('settings'));
  return { ...((cfg && cfg.vars) || {}), advAmounts: own, advAmountsMineSw: advMineSw(picks, own, general), advAmountsMineEn: advMineEn(picks, own, general) };
}
/** The clause that says whose amounts the asker is offered, in each language: `picks` is somebody who picks ANY staff member's name (an admin). */
function advMineSw(picks, own, general) {
  return picks ? 'wewe unamchagulia mfanyakazi yeyote, na viwango unavyopewa ni vya wadhifa wa huyo mfanyakazi (orodha ya jumla ni ' + general + ')' : 'vya wadhifa wako ni ' + own;
}
function advMineEn(picks, own, general) {
  return picks ? 'you pick any staff member, and the amounts you are offered are those of that person\'s role (the general list is ' + general + ')' : 'for your role they are ' + own;
}
/** Whether a key is in this host's environment. The key itself is never read here, only its presence. */
export const keyPresent = () => !!String(process.env.ANTHROPIC_API_KEY || '').trim();

/* ---------- the teams table, for the zone beside a person and the names their weekly figures are filed under ---------- */
let rowsCache = new WeakMap();                  // `let`: the reset for tests and the real-browser check starts it again (a WeakMap cannot be emptied)
async function teamRowsOf(db, nowMs) {
  const hit = rowsCache.get(db);
  if (hit && nowMs - hit.at < ROWS_TTL_MS) return hit.rows;
  let rows = [];
  try { const { data } = await db.from('teams').select(['team', 'zone'].concat(ZONE_ROLE_COLS).join(', ')); rows = data || []; } catch (e) { rows = []; }
  rowsCache.set(db, { at: nowMs, rows });
  return rows;
}
/* ---------- the sign-in names, for a question that asks who somebody is (handbook Part 350): the name, role and teams of each, never a code, and a lost phone's row is nobody. Read only for such a
   question, kept sixty seconds; a failed read is nobody (the helper says it does not know), never an error. ---------- */
let codeCache = new WeakMap();
async function codeRowsOf(db, nowMs) {
  const hit = codeCache.get(db);
  if (hit && nowMs - hit.at < ROWS_TTL_MS) return hit.rows;
  let rows = [];
  try { rows = (await fetchAll(() => db.from('access_codes').select('name, role, teams'))).filter(r => !isLostRole(r.role)); } catch (e) { rows = []; }
  codeCache.set(db, { at: nowMs, rows });
  return rows;
}
/** A promise that gives up after `ms` (rejecting with status 0), with its timer always cleared: nothing is left pending after the answer. */
function raceTimeout(p, ms) {
  let t;
  const late = new Promise((_, rej) => { t = setTimeout(() => rej(Object.assign(new Error('timeout'), { status: 0 })), ms); });
  return Promise.race([Promise.resolve(p), late]).finally(() => clearTimeout(t));
}
const withBudget = (p, ms) => new Promise(resolve => {
  const t = setTimeout(() => resolve(null), ms);
  Promise.resolve(p).then(v => { clearTimeout(t); resolve(v); }, () => { clearTimeout(t); resolve(null); });
});

/** How the person's teams did in the LAST FULL WEEK against the company's targets, from the performance record the weekly report keeps
    (api/_lib/performance.js). null when it is not known (an all-teams person, no record, no table, too slow): never guessed. A complete week,
    so that a Monday morning is not "behind" for having had one working day. */
const standingCache = new Map();
export async function standingOf(db, subject, cfg, nowMs = Date.now(), teamRows = null) {
  const teams = subject.teams;
  if (!teams || !teams.length || teams.length > 40) return null;
  const week = addDaysKey(weekMondayKey(nowMs), -7);
  const rows0 = teamRows || await teamRowsOf(db, nowMs);
  const names = registrySpellings(teams, rows0);
  const memoKey = week + '|' + names.map(K).sort().join(',') + '|' + cfg.std.sales + '|' + cfg.std.col + '|' + cfg.std.rec;
  const hit = standingCache.get(memoKey);
  if (hit && nowMs - hit.at < STANDING_TTL_MS) return hit.v;
  const got = await withBudget((async () => {
    const { data, error } = await db.from('performance_records').select('metric, name, value, basis')
      .eq('period', 'week').eq('period_start', week).eq('scope', 'team').in('name', names);
    return error ? null : (data || []);
  })(), STANDING_BUDGET_MS);
  let v = null;
  if (got && got.length) {
    const sum = {};
    for (const r of got) {
      const m = String(r.metric);
      const s = sum[m] || (sum[m] = { value: 0, basis: 0 });
      s.value += Number(r.value) || 0; s.basis += Number(r.basis) || 0;
    }
    // the whole percentage the way every board shows it (half and above rounds up: wholePct, api/_lib/recovery.js)
    const pct = m => (sum[m] && sum[m].basis > 0 ? wholePct((sum[m].value / sum[m].basis) * 100) : null);
    const have = { sales: pct('sales'), col: pct('collection'), rec: pct('recovery') };
    const std = cfg.std;
    const short = ['sales', 'col', 'rec'].filter(k => have[k] != null && have[k] < std[k]);
    if (have.sales != null || have.col != null || have.rec != null) v = { week, have, std: { ...std }, short, behind: short.length > 0 };
  }
  if (standingCache.size > 500) standingCache.clear();
  standingCache.set(memoKey, { at: nowMs, v });
  return v;
}

/* ---------- the request to the model ---------- */
export { SYSTEM_PROMPT };


/** The scoring of a question against a screen's words (a screen the question talks about is the one whose note is sent). */
function noteScore(q, id) {
  const qs = new Set((String(q).toLowerCase().match(/[a-z]{4,}/g) || []));
  let s = 0;
  if (qs.size) for (const w of tabWords(id)) if (qs.has(w)) s++;
  // the words staff use for the screen, in Swahili and English (claudian-cards-data.js): a question in Swahili finds the note too
  return s + tabKeyScore(q, id);
}
/** The screens this person may open: labels, and the notes of the few the question is about. Admin holds every screen. */
export function screensOf(subject, question) {
  const ids = Object.keys(TAB_NOTES).filter(id => subject.allTabs || (subject.tabs || []).includes(TAB_RIDES[id] || id));   // a screen that rides on a tab is told to whoever holds that tab
  const labels = ids.map(id => TAB_NOTES[id][0]);
  const scored = ids.map(id => [id, noteScore(question, id)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, MAX_NOTES);
  return { labels, notes: scored.map(([id]) => '- ' + TAB_NOTES[id][0] + ': ' + TAB_NOTES[id][1]) };
}
/** What is said about the person, after the cached front: their role, zone, teams, screens, the targets and how they did. The sentences are
    CTX's (claudian-knowledge.js: text for the model, never shown to a person); this function only chooses and fills them. */
export function buildContext(subject, q, lang, cfg, zoneLabel, standing, nowMs, cards, data, extra) {
  const L = [];
  L.push(CTX.head);
  L.push(CTX.date(todayKey(nowMs), lang));
  L.push(CTX.using(subject.source === 'call', !!subject.leader));
  L.push(CTX.who(subject.role, zoneLabel, CTX.teams(subject.teams)));
  if (subject.source === 'call') {
    L.push(CALL_NOTES);
  } else {
    const sc = screensOf(subject, q);
    L.push(CTX.screens(sc.labels));
    if (sc.notes.length) L.push(CTX.notes(sc.notes));
  }
  // which KINDS of figures this person may be given: what their screens and their phone allow (claudian-data.js); the model answers a figure question with the figures, and says so when it is outside this list
  L.push(CTX.figures(figuresFor(subject)));
  // who is who (handbook Part 174): the leaders of the person's own teams, and whom to ask for a code, only for a question that is about them
  if (extra && extra.people) L.push(extra.people.parts.length ? CTX.leaders(extra.people.parts, extra.people.more, extra.people.teams) : CTX.leadersNone(extra.people.teams));
  // when the record names somebody else than the leader who is asking (handbook Part 187): the fact, so that the answer says what the record holds and not that it is the truth about this person
  if (extra && extra.clash) L.push(CTX.clash(extra.clash));
  // who a name in the question is (handbook Part 350): the people found under it, by role and zone, never a phone, a staff ID or a code
  if (extra && extra.named && extra.named.parts.length) L.push(CTX.named(extra.named.parts, extra.named.more));
  if (extra && extra.contacts) L.push(CTX.contacts(extra.contacts));
  // how HOPE works, for the part of it the question touches: cards chosen in memory by claudian-cards.js, only those this person may be told
  if (cards && cards.length) L.push(CTX.rules(cards.map(c => '- ' + c.text)));
  // the figures the question needs, read from the screens' own reports for this person's own teams (claudian-data.js); the lines say what they are
  if (data && data.lines && data.lines.length) L.push(CTX.data(data.lines));
  L.push(CTX.targets({ ...cfg.targets, salesAmount: money(cfg.targets.salesAmount), recAmount: money(cfg.targets.recAmount) }, money(cfg.target),
    cfg.recTarget ? money(cfg.recTarget) : '', cfg.minSecs));
  L.push(standing ? CTX.standing(standing, v => (v == null ? CTX.unknown : v + '%')) : CTX.standingUnknown);
  // for a Swahili answer: what this person's own screen calls the things named above and in the glossary (handbook Part 348)
  if (lang === 'sw') { const names = swNames(GLOSSARY + '\n' + L.join('\n')); if (names.length) L.push(CTX.names(names)); }
  return L.join('\n');
}
/** The one user message: context, the last exchange (as quoted text, never as a turn the person could forge), the question. `qLang` is the language the question is written in
    (questionLang: 'sw', 'en' or null), said on the line above the question. */
export function buildUserMessage(context, q, hist, qLang) {
  const h = Array.isArray(hist) && hist.length ? hist[hist.length - 1] : null;
  const prev = h && typeof h === 'object' && (h.q || h.a)
    ? CTX.previous(cleanQuestion(h.q).slice(0, MAX_HISTORY_CHARS), plainText(h.a, MAX_HISTORY_CHARS))
    : '';
  return context + prev + CTX.question(q, qLang);
}
/** The whole request, in one place, so a test can read it. Nothing from the person reaches the model name, the length or the system text. */
export function buildRequest(userMessage) {
  return {
    model: CLAUDIAN_MODEL,
    max_tokens: MAX_OUTPUT_TOKENS,
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: userMessage }],
    thinking: { type: 'disabled' },
    output_config: { effort: 'low' },
  };
}

let clientPromise = null;
/** The SDK's client, made once; it reads ANTHROPIC_API_KEY from the environment itself. null when the SDK is not installed. */
async function defaultClient() {
  if (!clientPromise) {
    clientPromise = import('@anthropic-ai/sdk')
      .then(m => { const A = m.default || m.Anthropic; return new A({ timeout: REQUEST_TIMEOUT_MS, maxRetries: 1 }); })
      .catch(() => null);
  }
  return clientPromise;
}
export function resetClaudianForTests() { resetClaudianDataForTests(); clientPromise = null; inflight = 0; lastAsk.clear(); memFree.clear(); memUser.clear(); memAll.clear(); standingCache.clear(); rowsCache = new WeakMap(); codeCache = new WeakMap(); lastNote.at = 0; lastNote.text = ''; lastTestAt = 0; }
/** For the tests and the real-browser check only: the client the helper (and the test button) will use instead of the SDK's. */
export function setClaudianClientForTests(client) { clientPromise = Promise.resolve(client); }

/** What went wrong with the provider, in one of three kinds: the person's limit ("too many", billing), a busy provider, a setting wrong
    here (key). By status, never by words (a typed error class would need the SDK imported). */
export function classifyFailure(e) {
  const status = e && (e.status || (e.response && e.response.status));
  const msg = String((e && e.message) || '').toLowerCase();
  if (status === 429 || status === 402 || /credit balance|rate.?limit|usage limit|quota/.test(msg)) return 'limit';
  if (status === 401 || status === 403) return 'key';
  return 'busy';
}

/* ---------- THE TEMPORARY TEST BUTTON (owner, 26 Nov 2026: "i think i need a temporary test button") ----------
   The helper said "no key" and nobody could tell which host had been asked, what it saw, or what the provider would say to our request. The Settings card has a
   button that sends ONE request through the very path a question takes (the same model, the same system block, thinking off, effort low: buildRequest), asking for
   one word, and answers with what happened: the answer and what it cost, or the stage it stopped at and the provider's own words. Admin only (api/_lib/portal-core.js).
   Nothing is written to the chat log, no person's count moves, and nothing here is read from a database. TEMPORARY: to remove it, delete this block, claudianTest in
   portal-core.js (and its line in AUDITED), and the button and result in public/mod/admin.js. */
export const TEST_GAP_MS = 5000;
export const TEST_TIMEOUT_MS = 20000;
const TEST_MESSAGE = 'CONNECTION TEST from the owner (Settings). Reply with the single word OK.';
let lastTestAt = 0;
/** The provider's own words, short, with anything that looks like a key taken out. */
const KEYLIKE = new RegExp(['sk', 'ant', '[A-Za-z0-9_-]+'].join('-'), 'g');     // built, not written, so that no key-looking text is in the code (a test reads the source for one)
const wordsOf = (s, n = 300) => String(s == null ? '' : s).replace(KEYLIKE, '[key]').replace(/\s+/g, ' ').trim().slice(0, n);
const idOf = s => String(s == null ? '' : s).replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 64);
/** Which host answered, never a secret: so that the owner knows WHICH settings to look in (Vercel, its environment, and the commit that deployment was made from). */
export function hostOf(env) {
  const e = env || process.env;
  const vercel = !!(e.VERCEL || e.VERCEL_ENV || e.VERCEL_URL);
  const sha = e.VERCEL_GIT_COMMIT_SHA ? idOf(e.VERCEL_GIT_COMMIT_SHA).slice(0, 7) : null;
  return { host: vercel ? 'vercel' : 'other', env: e.VERCEL_ENV ? idOf(e.VERCEL_ENV).slice(0, 20) : null, commit: sha || null, region: e.VERCEL_REGION ? idOf(e.VERCEL_REGION).slice(0, 12) : null };
}
/** One real request, or the stage it stopped at: 'pace' (pressed again within five seconds), 'key' (no ANTHROPIC_API_KEY in this host's environment: nothing is sent),
    'sdk' (the library is not installed), 'provider' (the provider refused, limited or did not answer: its status, its error type and its own words) or 'ok'. */
export async function claudianTest(deps = {}) {
  const nowMs = deps.nowMs || Date.now();
  const host = hostOf(deps.env);
  if (!deps.noGap && nowMs - lastTestAt < TEST_GAP_MS) return { ok: false, stage: 'pace', host };
  lastTestAt = nowMs;
  if (!deps.client && !keyPresent()) return { ok: false, stage: 'key', host };
  const client = deps.client || await defaultClient();
  if (!client) return { ok: false, stage: 'sdk', host };
  const t0 = Date.now();
  let res = null, fail = null;
  try { res = await raceTimeout(client.messages.create(buildRequest(TEST_MESSAGE)), deps.timeoutMs || TEST_TIMEOUT_MS); } catch (e) { fail = e || new Error('failed'); }
  if (!fail && !res) fail = new Error('the provider sent no answer');
  const ms = Date.now() - t0;
  if (fail) {
    const status = Number(fail.status || (fail.response && fail.response.status)) || 0;
    let kind = classifyFailure(fail);
    if (kind === 'busy' && (status === 400 || status === 404 || status === 413 || status === 422)) kind = 'request';
    lastNote.at = nowMs;
    lastNote.text = kind === 'key' ? 'the provider refused the key' : kind === 'limit' ? 'the provider said limit or credit' : kind === 'request' ? 'the provider rejected our request' : 'the provider did not answer';
    const body = fail.error && typeof fail.error === 'object' ? fail.error : null;
    const type = body && body.error && body.error.type ? body.error.type : body && body.type && body.type !== 'error' ? body.type : '';
    return { ok: false, stage: 'provider', kind, status: status || null, type: idOf(type) || null, requestId: idOf(fail.requestID || fail.request_id) || null, words: wordsOf(fail.message), ms, host };
  }
  const u = res.usage || {};
  const text = Array.isArray(res.content) ? res.content.filter(c => c && c.type === 'text').map(c => c.text).join(' ') : '';
  lastNote.at = 0; lastNote.text = '';
  return { ok: true, stage: 'ok', ms, model: CLAUDIAN_MODEL, served: wordsOf(res.model, 60), answer: wordsOf(text, 160), stop: wordsOf(res.stop_reason, 30),
    tokensIn: (u.input_tokens | 0) + (u.cache_creation_input_tokens | 0) + (u.cache_read_input_tokens | 0), tokensOut: u.output_tokens | 0, cacheRead: u.cache_read_input_tokens | 0, host };
}

/* ---------- the counts that limit a person, and the log ---------- */
/** One more typed question answered without the model, for this person and day: the count after it. */
function bumpFree(subject, nowMs) {
  const day = todayKey(nowMs), k = day + '|' + subject.key;
  const n = (memFree.get(k) || 0) + 1;
  memFree.set(k, n);
  if (memFree.size > 5000) { for (const key of memFree.keys()) if (!key.startsWith(day + '|')) memFree.delete(key); if (memFree.size > 5000) memFree.clear(); }
  return n;
}
/** The ceiling on what is answered without the model (a typed question, a greeting, a tap on a ready question): null while the person is under it; over it, the answer to give. The first
    one over writes ONE row that says the ceiling was met, and the rest write none. `what` says which door it was ('typed' or 'tap'). */
async function freeCeiling(db, subject, base, lang, nowMs, what, q) {
  const n = bumpFree(subject, nowMs);
  if (n <= FREE_TYPED_DAILY) return null;
  if (n === FREE_TYPED_DAILY + 1) await logChat(db, { ...baseRow(subject, '', lang, nowMs), mode: 'limit', question: q, answer: null, note: what + ' ceiling (' + FREE_TYPED_DAILY + ' a day without the model)' });
  return { ...base, mode: 'limit', answer: hardHint(lang, nowMs), left: 0 };
}
let inflight = 0;
const lastAsk = new Map();           // user key -> ms of the last question
const memFree = new Map();           // day|user key -> typed questions answered WITHOUT the model today (this server)
const memUser = new Map();           // day|user key -> questions answered by the model today (this server)
const memAll = new Map();            // day -> the same, for everybody
const countMissingUntil = new WeakMap();
const allCache = new WeakMap();
const tableMissing = e => /claudian_chats|does not exist|schema cache|relation/i.test(String((e && e.message) || e || ''));
async function countRows(db, day, key) {
  const miss = countMissingUntil.get(db);
  if (miss && Date.now() < miss) return null;
  try {
    let q = db.from('claudian_chats').select('id', { count: 'exact', head: true }).eq('day', day).eq('mode', 'ai');
    if (key) q = q.eq('user_key', key);
    const r = await q;
    if (r.error) { if (tableMissing(r.error)) countMissingUntil.set(db, Date.now() + 60000); return null; }
    return typeof r.count === 'number' ? r.count : null;
  } catch (e) { if (tableMissing(e)) countMissingUntil.set(db, Date.now() + 60000); return null; }
}
/** Questions the model has answered for this person today, and for everybody: the larger of the database's count and this server's own. */
export async function usageToday(db, subject, nowMs) {
  const day = todayKey(nowMs);
  const mine = Math.max((await countRows(db, day, subject.key)) || 0, memUser.get(day + '|' + subject.key) || 0);
  let all = allCache.get(db);
  if (!all || all.day !== day || nowMs - all.at > 60000) { all = { day, at: nowMs, n: (await countRows(db, day, null)) || 0 }; allCache.set(db, all); }
  return { mine, all: Math.max(all.n, memAll.get(day) || 0) };
}
function bump(subject, nowMs) {
  const day = todayKey(nowMs);
  memUser.set(day + '|' + subject.key, (memUser.get(day + '|' + subject.key) || 0) + 1);
  memAll.set(day, (memAll.get(day) || 0) + 1);
  if (memUser.size > 5000) memUser.clear();
}
const zoneText = (subject, rows) => {
  try { const a = zoneAnswer({ name: subject.name, teams: subject.teams }, rows); return a.zone || (a.zoneAll ? 'ALL ZONES' : a.zoneUnset ? 'NO ZONE SET' : ''); } catch (e) { return ''; }
};
const logMissingUntil = new WeakMap();
export const lastNote = { at: 0, text: '' };
/** One row of the Hope Ai tab. Never throws: a log that fails must not fail an answer. */
export async function logChat(db, row) {
  const miss = logMissingUntil.get(db);
  if (miss && Date.now() < miss) return false;
  try {
    const { error } = await db.from('claudian_chats').insert(row);
    if (error) { if (tableMissing(error)) logMissingUntil.set(db, Date.now() + 60000); return false; }
    return true;
  } catch (e) { if (tableMissing(e)) logMissingUntil.set(db, Date.now() + 60000); return false; }
}
const teamsText = teams => (!teams ? 'ALL' : teams.length <= 12 ? teams.join(', ') : teams.slice(0, 12).join(', ') + ' +' + (teams.length - 12)).slice(0, 240);
function baseRow(subject, zone, lang, nowMs) {
  return { day: todayKey(nowMs), source: subject.source, user_key: subject.key, user_name: String(subject.name || '').slice(0, 80), role: String(subject.role || '').slice(0, 60),
    teams: teamsText(subject.teams), zone: String(zone || '').slice(0, 80), lang, thread: subject.key + ':' + todayKey(nowMs) };
}

/* ---------- the one entry point ---------- */
/** What a person asks, and what they get back. `body`: { op: 'status' | 'faq' | 'ask', q, id, lang, hist }. Every answer is { ok-shaped }, never an
    error to the person: a limit, a busy provider and a missing key all come back as words. `deps` is for tests: { client, nowMs }. */
export async function claudianHandle(db, subject, body, deps = {}) {
  const nowMs = deps.nowMs || Date.now();
  const b = body && typeof body === 'object' ? body : {};
  const lang = langOf(b.lang);
  const op = b.op === 'ask' || b.op === 'faq' ? b.op : 'status';
  const cfg = await loadCfg(db, nowMs);
  const aiOn = cfg.on && (!!deps.client || keyPresent());
  const base = { name: CLAUDIAN_NAME, lang, ai: aiOn };
  const choices = () => faqChoices(subject, lang);

  if (op === 'status') {
    let left = null;
    if (aiOn) { const u = await usageToday(db, subject, nowMs); left = Math.max(0, cfg.userDaily - u.mine); }
    return { ...base, mode: aiOn ? 'ai' : 'faq', faq: choices(), left, limit: aiOn ? cfg.userDaily : null };
  }

  if (op === 'faq') {
    const a = faqAnswer(String(b.id || ''), subject, lang, varsFor(cfg, subject));
    if (!a) return { ...base, mode: 'faq', answer: FIXED.refused[lang], faq: choices() };
    const over = await freeCeiling(db, subject, base, lang, nowMs, 'tap', a.q.slice(0, MAX_QUESTION_CHARS));
    if (over) return over;
    const zone = zoneText(subject, await teamRowsOf(db, nowMs));
    await logChat(db, { ...baseRow(subject, zone, lang, nowMs), mode: 'faq', faq_id: a.id, question: a.q.slice(0, MAX_QUESTION_CHARS), answer: null });
    return { ...base, mode: 'faq', id: a.id, q: a.q, answer: a.a };
  }

  // ---- op === 'ask' ----
  const askedAt = Date.now();                                  // what the model is waited for depends on how much of the page's patience the question has used (modelWaitMs)
  const q = cleanQuestion(b.q);
  if (!q) return { ...base, mode: 'faq', answer: FIXED.empty[lang], faq: choices() };
  // THE PERSON'S OWN PACE, whether the AI is answering or not: the page waits for each answer, so only a script asks twice in two seconds. (It used to be asked only of a question the model
  // answered, so a typed question with the AI off wrote a log row as fast as it was sent: the second reader of Part 163.)
  const last = lastAsk.get(subject.key) || 0;
  if (nowMs - last < MIN_GAP_MS && !deps.noGap) return { ...base, mode: 'busy', answer: FIXED.slow[lang] };
  lastAsk.set(subject.key, nowMs);
  if (lastAsk.size > 5000) lastAsk.clear();
  const talk = smallTalk(q, lang);
  if (talk || !aiOn) {
    const over = await freeCeiling(db, subject, base, lang, nowMs, 'typed', q);
    if (over) return over;
  }
  const rows = await teamRowsOf(db, nowMs);
  const zone = zoneText(subject, rows);
  const row = baseRow(subject, zone, lang, nowMs);
  // a bike officer's top bar is their own list, so the helper gives them no team figures: the boot's own rule, on the rows just read (unknown rows: none either)
  if (subject.source === 'call' && subject.cu) subject.bike = rows.length ? isBikeView(subject.cu.name, subject.cu.role, rows) : true;

  if (talk) {
    await logChat(db, { ...row, mode: 'canned', question: q, answer: talk, tokens_in: 0, tokens_out: 0 });
    return { ...base, mode: 'canned', answer: talk };
  }
  if (!aiOn) {
    // The typing box is there for everybody (Part 163). With no model to answer it, the question is matched, in memory, to the ready answers THIS person may be
    // offered: nothing is read, nothing is spent, and a person is never answered from a screen they do not hold.
    const why = cfg.on ? 'no key or sdk' : 'agent off';
    const m = faqMatch(subject, q);
    const near = m.near.map(n => ({ id: n.id, q: faqLabel(n.id, lang) })).filter(n => n.q);
    const nearNote = m.near.length ? ' \u00b7 near: ' + m.near.map(n => n.id).join(', ') : '';
    const a = m.best ? faqAnswer(m.best.id, subject, lang, varsFor(cfg, subject)) : null;
    if (a) {
      await logChat(db, { ...row, mode: 'match', faq_id: a.id, question: q, answer: a.a.slice(0, 1200), tokens_in: 0, tokens_out: 0, note: why + ' \u00b7 score ' + m.best.score + nearNote });
      return { ...base, mode: 'match', id: a.id, q: a.q, answer: a.a, near };
    }
    await logChat(db, { ...row, mode: 'nomatch', question: q, answer: null, tokens_in: 0, tokens_out: 0, note: why + (m.tie ? ' \u00b7 tie' : '') + (m.figure ? ' \u00b7 figure' : '') + nearNote });
    return { ...base, mode: 'nomatch', answer: (m.figure ? FIXED.noFigure : FIXED.noMatch)[lang], near };
  }

  // the day's limits (the person's own pace was asked above, for every typed question)
  const used = await usageToday(db, subject, nowMs);
  if (used.mine >= cfg.userDaily || used.all >= cfg.allDaily) {
    const why = used.mine >= cfg.userDaily ? 'person limit' : 'company limit';
    await logChat(db, { ...row, mode: 'limit', question: q, answer: null, note: why });
    return { ...base, mode: 'limit', answer: hardHint(lang, nowMs), left: 0 };
  }
  // A PLACE IN LINE IS TAKEN HERE, where the line is counted, and given back on every way out: nine people asking at once cannot all be let through
  // because none of them had yet got as far as the model.
  if (inflight >= MAX_INFLIGHT) return { ...base, mode: 'busy', answer: hardHint(lang, nowMs) };
  inflight++;
  try {
    const standing = await standingOf(db, subject, cfg, nowMs, rows);
    const cards = pickCards(subject, q);
    // A question that needs figures ("which team has not called today?") has the reports read, for the teams this person holds and only if the screen is theirs.
    let data = null;
    const wanted = cfg.data ? viewsFor(subject, q) : [];
    if (wanted.length) {
      try { data = await readViews(db, subject, wanted, nowMs, { std: cfg.std, names: ts => registrySpellings(ts, rows) }); } catch (e) { data = null; }
    }
    // WHO IS WHO and WHOM TO ASK FOR A CODE (handbook Part 174): worked out from the teams rows already read above and the settings already read: no read, and only a question about them carries the lines
    const people = wantsPeople(q) ? leadersOf(subject, rows, q) : null;
    // WHO A NAME IS (handbook Part 350): only a question that asks who somebody is reads the sign-in names, their name, role and teams and nothing else
    const asked = namesAsked(q);
    const named = asked.length ? peopleNamed(await codeRowsOf(db, nowMs), asked, subject, rows, cfg.contacts) : null;
    const contacts = wantsCode(q) || wantsContact(q) ? cfg.contacts : null;
    const clash = people ? clashOf(subject, rows) : null;                  // the same rows: a question about people, a leader signed in for teams whose record names somebody else
    // THE LANGUAGE OF THE ANSWER (handbook Part 200): the question's own when its small words say which (a Swahili question typed in a panel set to English is still answered in Swahili, and the
    // lines the system adds after the model's words follow it); else the panel's, exactly as before. The chat's row keeps the panel's language.
    const ql = questionLang(q), al = ql || lang;
    const req = buildRequest(buildUserMessage(buildContext(subject, q, al, cfg, zone, standing, nowMs, cards, data, { people, contacts, clash, named }), q, b.hist, ql));
    const t0 = Date.now();
    let res = null, fail = null;
    try {
      const client = deps.client || await defaultClient();
      if (!client) throw Object.assign(new Error('SDK not installed'), { status: 0 });
      res = await raceTimeout(client.messages.create(req), modelWaitMs(Date.now() - askedAt));
    } catch (e) { fail = e; }
    const ms = Date.now() - t0;

    if (fail) {
      const kind = classifyFailure(fail);
      lastNote.at = nowMs; lastNote.text = kind === 'key' ? 'the provider refused the key' : kind === 'limit' ? 'the provider said limit or credit' : 'the provider did not answer';
      // A request the provider calls malformed (400) is OUR fault and the one thing nobody can see from a person's screen: its own words go in the note
      // (the provider's message is about the request, never a key or a person), so that the owner reads what to put right.
      const why = fail.status === 400 && fail.message && kind !== 'limit' ? ': ' + String(fail.message).replace(/\s+/g, ' ').slice(0, 160) : '';
      await logChat(db, { ...row, mode: kind === 'limit' ? 'limit' : 'busy', question: q, answer: null, ms, note: lastNote.text + (fail.status ? ' (' + fail.status + ')' : '') + why });
      return { ...base, mode: kind === 'limit' ? 'limit' : 'busy', answer: hardHint(lang, nowMs) };
    }
    const u = (res && res.usage) || {};
    const text = res && Array.isArray(res.content) ? res.content.filter(c => c && c.type === 'text').map(c => c.text).join('\n') : '';
    let answer = res && res.stop_reason === 'refusal' ? FIXED.refused[al] : cleanReply(text, { truncated: !!res && res.stop_reason === 'max_tokens' });
    if (!answer) answer = FIXED.refused[al];
    // A concern the owner ordered an instruction for (handbook Part 165): the instruction goes after the model's answer, word for word, whatever the model wrote.
    const hint = res && res.stop_reason !== 'refusal' ? concernHint(subject, q, al, answer) : null;
    if (hint) answer = answer + '\n\n' + hint;
    // The record disagrees with the person (handbook Part 187): the question and whom to ask follow the model's words, once, word for word. Not after a refusal, and not when the model already named whom to ask.
    if (clash && res && res.stop_reason !== 'refusal' && answer !== FIXED.refused[al] && !/PMO Data/i.test(answer)) answer = answer + '\n\n' + clashNote(al, cfg.contacts);
    bump(subject, nowMs);
    const allc = allCache.get(db); if (allc) allc.n++;
    await logChat(db, { ...row, mode: 'ai', question: q, answer: answer.slice(0, LOG_ANSWER_CHARS), tokens_in: (u.input_tokens | 0) + (u.cache_creation_input_tokens | 0) + (u.cache_read_input_tokens | 0),
      tokens_out: u.output_tokens | 0, cache_read: u.cache_read_input_tokens | 0, ms, behind: standing ? !!standing.behind : null,
      note: [res && res.stop_reason && res.stop_reason !== 'end_turn' ? String(res.stop_reason).slice(0, 40) : '', cards.length ? 'cards: ' + cards.map(c => c.id).join(', ') : '',
        data && data.notes && data.notes.length ? 'data: ' + data.notes.join(', ') : '',
        // what the answer stood on besides the cards and the figures: the leaders of the person's teams, and the two names for a code (handbook Part 174)
        people ? 'people: ' + people.parts.length + (people.more ? '+' + people.more : '') : '', named ? 'who: ' + named.parts.length + (named.more ? '+' + named.more : '') : '', contacts ? 'contacts' : '', clash ? 'clash: ' + clash.col : ''].filter(Boolean).join(' · ') || null });
    return { ...base, mode: 'ai', answer, left: Math.max(0, cfg.userDaily - used.mine - 1) };
  } finally { inflight--; }
}

/** The state of the helper for the admin's Settings card (never the key, only whether one is present). */
export async function claudianState(db, nowMs = Date.now()) {
  const cfg = await loadCfg(db, nowMs);
  const day = todayKey(nowMs);
  const all = (await countRows(db, day, null)) || memAll.get(day) || 0;
  return { on: cfg.on, keyPresent: keyPresent(), model: CLAUDIAN_MODEL, name: CLAUDIAN_NAME, userDaily: cfg.userDaily, allDaily: cfg.allDaily, today: all,
    targets: cfg.targets, lastProblem: lastNote.text ? { at: lastNote.at, text: lastNote.text } : null };
}
