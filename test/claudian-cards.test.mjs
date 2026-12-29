/* THE KNOWLEDGE CARDS (handbook Part 159) -- the engine that picks, for each question, the few cards of how HOPE works that it touches, and holds the
   rule that a person is never sent a card about a screen they may not open.

     "So I believe Claudian-PMO has both knowledge from this chat and db to know how we really deal with everything well"   -- the owner, 25 Nov 2026

   (It had neither: eight glossary lines and a line for each screen, matched by English words only.) The engine is tested here on made-up cards, so that
   what it does is held apart from what the cards say; the cards themselves are tested below it. */
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const K = await import('../api/_lib/claudian-cards.js');

const C = (id, keys, text, over = {}) => ({ id, tabs: [], where: 'both', leader: false, keys, text, ...over });
const LEAVE = C('leave', ['likizo', 'leave', 'holiday', 'ruhusa'], 'Leave: ask on Leave request.', { tabs: ['leavereq', 'leaveappr'], where: 'web' });
const LEGAL = C('legal', ['notisi', 'demand', 'notice', 'wakili'], 'A demand notice needs the rule.', { tabs: ['legal'], where: 'web' });
const CALLS = C('calls', ['piga', 'simu', 'call', 'portfolio', 'nikipiga'], 'A portfolio call is longer than the minimum.');
const EXPDEF = C('expdef', ['exp.def', 'expdef', 'leader', 'kiongozi', 'orodha'], 'Exp.Def is the leader list.', { tabs: ['defexp'], leader: true });
const PHONEONLY = C('phone', ['search', 'tafuta', 'namba'], 'Search finds a customer by name, REF or phone.', { where: 'phone' });
const ALL = [LEAVE, LEGAL, CALLS, EXPDEF, PHONEONLY];

const ADMIN = { source: 'portal', allTabs: true, tabs: [] };
const CLERK = { source: 'portal', allTabs: false, tabs: ['dashboard'] };
const HR = { source: 'portal', allTabs: false, tabs: ['leavereq'] };
const FO = { source: 'call', leader: false };
const GMO = { source: 'call', leader: true };

test('THE WORDS OF A QUESTION: lowercase, accents off, letters and digits only; anything that is not text has none', () => {
  assert.deepEqual(K.wordsOf('  Nifanye NINI, kama Mteja HAJALIPA?! (Leo) 2dc+ '), ['nifanye', 'nini', 'kama', 'mteja', 'hajalipa', 'leo', '2dc']);
  assert.deepEqual(K.wordsOf('Mkopo wa Ruhusá — café'), ['mkopo', 'wa', 'ruhusa', 'cafe']);
  for (const v of [null, undefined, '', '   ', '?!', 12, {}, []]) assert.ok(Array.isArray(K.wordsOf(v)));
  assert.deepEqual(K.wordsOf(null), []); assert.deepEqual(K.wordsOf(undefined), []);
});

test('A KEY: three letters or fewer is a whole word; longer is a stem that any word holding it touches ("piga" in "nikipiga"), and nothing else does', () => {
  assert.equal(K.keyHit(['nikipiga'], 'piga'), true);
  assert.equal(K.keyHit(['leaves'], 'leave'), true);
  assert.equal(K.keyHit(['leave'], 'leave'), true);
  assert.equal(K.keyHit(['pigo'], 'piga'), false);
  assert.equal(K.keyHit(['def'], 'def'), true);
  assert.equal(K.keyHit(['default', 'defaulters'], 'def'), false, 'a short key is the word itself');
  assert.equal(K.keyHit(['par'], 'par'), true); assert.equal(K.keyHit(['partial'], 'par'), false);
  assert.equal(K.keyHit(['simu'], 'SIMU'), true, 'the key is read in lowercase');
  for (const k of ['', null, undefined]) assert.equal(K.keyHit(['simu'], k), false);
  assert.equal(K.keyHit([], 'simu'), false);
});

test('ONE SLIP IS FORGIVEN IN A LONG KEY AND NOWHERE ELSE: a letter missed, added, wrong or two swapped in "restructure"; never in a key under seven letters ("hatari" is not "habari")', () => {
  for (const w of ['restrcture', 'restructure', 'restructuree', 'restrucutre', 'restructura']) assert.equal(K.keyHit([w], 'restructure', true), true, w);
  assert.equal(K.keyHit(['restrcture'], 'restructure'), false, 'off unless asked');
  for (const w of ['restcture', 'restrukchure', 'restruct']) assert.equal(K.keyHit([w], 'restructure', true), false, 'two slips or more: ' + w);
  assert.equal(K.keyHit(['habari'], 'hatari', true), false, 'a six-letter key is exact: a greeting is not the portfolio at risk');
  assert.equal(K.keyHit(['uplod'], 'upload', true), false);
  assert.equal(K.keyHit(['nafungaje'], 'kufunga', true), false);
});

test('A PHRASE KEY (words joined by an underscore) is touched only by those words one after the other: the field "Ana namba nyingine" is not each of its words alone', () => {
  const t = w => K.wordsOf(w);
  assert.equal(K.keyHit(t('Ana namba nyingine ni nini?'), 'ana_namba_nyingine'), true);
  assert.equal(K.keyHit(t('weka ana namba nyingine'), 'ana_namba_nyingine'), true);
  assert.equal(K.keyHit(t('namba nyingine ana'), 'ana_namba_nyingine'), false, 'in the order of the phrase');
  assert.equal(K.keyHit(t('ana ya namba nyingine'), 'ana_namba_nyingine'), false, 'one after the other');
  assert.equal(K.keyHit(t('namba nyingine'), 'ana_namba_nyingine'), false, 'all of its words');
  assert.equal(K.keyHit(t('Exp.Def ya leo'), 'exp_def'), true, 'a dot is a word break: Exp.Def is "exp def"');
  assert.equal(K.keyHit(t('expdef'), 'exp_def'), false);
  assert.equal(K.keyHit(t('nambari nyingine ana'), 'namba_nyingine'), true, 'a part of four letters or more starts a word ("nambari")');
  assert.equal(K.keyHit(t('ana'), 'ana_'), true); assert.equal(K.keyHit([], 'a_b'), false); assert.equal(K.keyHit(t('x'), '_'), false);
  // a phrase key weighs like any key: how few cards carry it
  const cards = [mk('a', ['ana_namba_nyingine', 'zzzz1']), mk('b', ['namba', 'nyingine', 'zzzz2']), mk('c', ['yyyy1']), mk('d', ['yyyy2'])];
  assert.deepEqual(K.pickFrom(cards, CLERK, 'weka ana namba nyingine').map(x => x.id), ['a'], 'the phrase brings its card alone');
  assert.deepEqual(K.pickFrom(cards, CLERK, 'namba nyingine').map(x => x.id), [], 'two ordinary words shared by cards do not');
});

test('A KEY SCORE counts each distinct key once, whatever its case, and ignores empty ones', () => {
  const t = K.wordsOf('naomba likizo ya likizo leo kwa leave');
  assert.equal(K.keyScore(t, ['likizo', 'LIKIZO', 'leave', '', null, 'hakuna']), 2);
  assert.equal(K.keyScore(t, undefined), 0); assert.equal(K.keyScore([], ['likizo']), 0);
});

test('WHO MAY BE SENT A CARD, in the portal: a card with no screens goes to everybody; one with screens only to a person who holds one of them (the admin holds all); how the phone works is nothing restricted', () => {
  assert.equal(K.cardAllowed(CALLS, CLERK), true);
  assert.equal(K.cardAllowed(LEGAL, CLERK), false, 'the Legal tab is not theirs');
  assert.equal(K.cardAllowed(LEGAL, ADMIN), true);
  assert.equal(K.cardAllowed(LEAVE, HR), true, 'one of the two leave screens is enough');
  assert.equal(K.cardAllowed(LEAVE, CLERK), false);
  assert.equal(K.cardAllowed(LEAVE, { source: 'portal', tabs: undefined }), false, 'no tabs at all');
  assert.equal(K.cardAllowed(PHONEONLY, ADMIN), true, 'a head-office person may be told how the phone app works');
  assert.equal(K.cardAllowed(PHONEONLY, CLERK), true);
  assert.equal(K.cardAllowed({ ...PHONEONLY, tabs: ['defexp'] }, CLERK), false, 'a card about a screen is for the people who hold the screen, in whichever app it is asked');
  assert.equal(K.cardAllowed({ ...LEGAL, tabs: undefined }, CLERK), true, 'a card with no tab list is a card for everybody (the data test forbids a restricted one)');
});

test('WHO MAY BE SENT A CARD, on the phone: never a portal-only card; a leader\'s card only to a leader; and no card about a screen the phone does not show', () => {
  assert.equal(K.cardAllowed(CALLS, FO), true);
  assert.equal(K.cardAllowed(LEAVE, GMO), false, 'portal only');
  assert.equal(K.cardAllowed(LEGAL, GMO), false);
  assert.equal(K.cardAllowed(PHONEONLY, FO), true);
  assert.equal(K.cardAllowed(EXPDEF, FO), false, 'a leader\'s card, an officer asked');
  assert.equal(K.cardAllowed(EXPDEF, GMO), true, 'Exp.Def is a screen the phone shows a leader too');
  assert.equal(K.cardAllowed(C('x', ['a'], 'x', { tabs: ['legal'], where: 'both' }), GMO), false, 'a card about a restricted screen never reaches the phone, even marked both');
  // fleet: the teams' cars in HOPE Calls, for the admin and a ticked supervisor (handbook Part 281)
  assert.ok([...K.PHONE_TABS].every(t => ['calls', 'followup', 'promises', 'defexp', 'expdfrep', 'fleet'].includes(t)), 'the phone shows only these');
});

/* The weight of a key is how few cards carry it: 1 for a key of one card only (so it brings its card alone), less for a key several cards share (it needs
   a second), and under half for an ordinary word of the two languages ("leo", "saturday"), which can never bring a card alone. */
const mk = (id, keys) => C(id, keys, id + ' text');
test('A KEY ONLY ONE CARD HAS BRINGS ITS CARD ALONE; A KEY SEVERAL SHARE NEEDS A SECOND; AN ORDINARY WORD NEVER BRINGS A CARD ALONE', () => {
  const cards = [mk('a', ['alpha', 'shared', 'common']), mk('b', ['beta', 'shared', 'other']), mk('c', ['gamma', 'shared', 'other']), mk('d', ['delta', 'leo', 'extra']), mk('e', ['epsilon', 'leo']), mk('f', ['zeta']), mk('g', ['eta']), mk('h', ['theta'])];
  const ids = q => K.pickFrom(cards, CLERK, q).map(x => x.id);
  assert.deepEqual(ids('alpha'), ['a'], 'a key of one card');
  assert.deepEqual(ids('shared'), [], 'a key of three cards is not enough alone');
  assert.deepEqual(ids('shared other'), ['b', 'c'], 'but two keys of the same cards are; list order breaks the tie');
  assert.deepEqual(ids('other'), [], 'a key of two cards');
  assert.deepEqual(ids('leo'), [], 'an ordinary word, shared by two cards');
  assert.deepEqual(ids('leo delta'), ['d'], 'and with a second hit it counts');
  assert.deepEqual(ids('nothing here'), []); assert.deepEqual(ids(''), []); assert.deepEqual(ids(null), []); assert.deepEqual(ids('the of and'), []);
  const lone = [mk('x', ['saturday', 'qqqq']), mk('y', ['rare', 'wwww'])];
  assert.deepEqual(K.pickFrom(lone, CLERK, 'saturday').map(x => x.id), [], 'a day of the week is not a topic even when only one card has it');
  assert.deepEqual(K.pickFrom(lone, CLERK, 'saturday rare').map(x => x.id), ['y']);
  assert.ok(K.COMMON_WORDS.has('leo') && K.COMMON_WORDS.has('saturday') && K.COMMON_WORDS.has('jana'));
  assert.ok(K.MIN_CARD_SCORE > 0.9 && K.MIN_CARD_SCORE <= 1, 'one unique key is enough, an ordinary word is not');
});

test('PICKING: the best match first, ties in the list\'s order, at most three cards, and after the first only cards worth at least half of it', () => {
  const a = mk('a', ['alpha1', 'beta1', 'gamma1']), b = mk('b', ['alpha1', 'beta1', 'gamma1', 'delta1']), c = mk('c', ['alpha1']), d = mk('d', ['alpha1', 'beta1']), e = mk('e', ['zzzzz']);
  const all = [a, b, c, d, e, mk('f', ['uuuuu']), mk('g', ['vvvvv'])];
  const ids = (q, o) => K.pickFrom(all, CLERK, q, o).map(x => x.id);
  assert.deepEqual(ids('alpha1 beta1 gamma1 delta1'), ['b', 'a'], 'the best first; "d" shares two of the four keys and is worth under half of "b", so it is left out');
  assert.deepEqual(ids('beta1 gamma1 alpha1'), ['a', 'b', 'd'], 'two cards that touch the same three keys go in list order, and "d" (two of the three) is worth more than half of them');
  assert.deepEqual(ids('zzzzz uuuuu vvvvv'), ['e', 'f', 'g'], 'three cards of equal worth, in list order; a fourth would not go');
  assert.deepEqual(ids('delta1'), ['b'], 'a key of one card');
  assert.deepEqual(ids('zzzzz'), ['e']);
  assert.deepEqual(ids('alpha1 beta1 gamma1 delta1', { maxCards: 1 }), ['b']);
  assert.deepEqual(ids('alpha1 beta1 gamma1 delta1', { minScore: 99 }), []);
  assert.equal(K.pickFrom(undefined, ADMIN, 'likizo').length, 0); assert.deepEqual(K.pickFrom('nope', ADMIN, 'likizo'), []);
  // after the first, only a card worth at least half of it: the weak one that shares one key is left out
  const strong = mk('strong', ['uniqa', 'uniqb', 'uniqc']), weak = mk('weak', ['uniqa', 'filler']);
  assert.deepEqual(K.pickFrom([strong, weak, mk('p', ['pppp']), mk('q', ['qqqq']), mk('r', ['rrrr']), mk('s', ['ssss'])], CLERK, 'uniqa uniqb uniqc').map(x => x.id), ['strong'], 'the other card shares one of the three keys');
});

test('PICKING IS CAPPED IN CHARACTERS TOO: a card that would pass the limit is skipped and a shorter one after it still goes', () => {
  const big = C('big', ['alpha', 'bigk'], 'x'.repeat(800)), mid = C('mid', ['alpha', 'midk'], 'y'.repeat(500)), small = C('small', ['alpha', 'smallk'], 'z'.repeat(100));
  const pad = [mk('p', ['pppp']), mk('q', ['qqqq']), mk('r', ['rrrr'])];
  const q = 'alpha bigk midk smallk';
  assert.deepEqual(K.pickFrom([big, mid, small, ...pad], CLERK, q).map(x => x.id), ['big', 'small'], 'big (800) fits, mid (500) would pass 1,100, small (100) fits');
  assert.deepEqual(K.pickFrom([mid, big, small, ...pad], CLERK, q).map(x => x.id), ['mid', 'small'], 'mid, then big would pass the limit, then small');
  assert.ok(K.pickFrom([big, mid, small, ...pad], CLERK, q).reduce((n, x) => n + x.text.length, 0) <= K.MAX_CARDS_CHARS);
});

test('A SWAHILI QUESTION FINDS ITS CARD, an English one the same card, and the other person\'s restricted cards are never among them', () => {
  const pick = (who, q) => K.pickFrom([...ALL, mk('filler1', ['fillera']), mk('filler2', ['fillerb']), mk('filler3', ['fillerc'])], who, q).map(x => x.id);
  assert.deepEqual(pick(HR, 'Naomba kuomba likizo, nifanyeje?'), ['leave']);
  assert.deepEqual(pick(HR, 'How do I ask for leave'), ['leave']);
  assert.deepEqual(pick(CLERK, 'Naomba kuomba likizo, nifanyeje?'), [], 'a person who may not open the leave screens is not told how it works');
  assert.deepEqual(pick(CLERK, 'Notisi ya demand inatolewa lini?'), [], 'nor the legal rule');
  assert.deepEqual(pick(ADMIN, 'Notisi ya demand inatolewa lini?'), ['legal']);
  assert.deepEqual(pick(FO, 'nikipiga simu kwa mteja, inahesabika?'), ['calls']);
  assert.deepEqual(pick(FO, 'tafuta namba ya mteja'), ['phone'], 'the phone card');
  assert.deepEqual(pick(ADMIN, 'tafuta namba ya mteja'), ['phone'], 'and a head-office person is told how the phone\'s search works too');
  assert.deepEqual(pick(FO, 'Notisi ya demand inatolewa lini?'), [], 'an officer on a phone is never told the legal rule');
});

test('PICKING CHANGES NOTHING AND ANSWERS THE SAME TWICE: the cards are not copied into other objects they could be changed through, and junk in the list is skipped', () => {
  const list = [LEAVE, null, undefined, 5, {}, { id: 'no-text', keys: ['likizo'] }, CALLS, mk('p', ['pppp']), mk('q', ['qqqq']), mk('r', ['rrrr'])];
  const snapshot = JSON.stringify(list);
  const a = K.pickFrom(list, ADMIN, 'likizo piga simu'), b = K.pickFrom(list, ADMIN, 'likizo piga simu');
  assert.deepEqual(a, b); assert.equal(JSON.stringify(list), snapshot);
  assert.deepEqual(a.map(x => x.id).sort(), ['calls', 'leave']);
  a[0].text = 'changed'; assert.notEqual(LEAVE.text, 'changed'); assert.notEqual(CALLS.text, 'changed');
  assert.deepEqual(K.pickFrom(undefined, ADMIN, 'likizo'), []);
  assert.deepEqual(K.pickFrom([{ ...LEAVE, tabs: undefined, keys: ['likizo'] }, mk('p', ['pppp']), mk('q', ['qqqq'])], undefined, 'likizo').length, 1, 'no subject is a portal person with no screens: only the card for everybody');
});

test('THE SCREEN WORDS: an unknown screen scores nothing', () => {
  assert.equal(K.tabKeyScore('likizo', 'no-such-screen'), 0);
  assert.equal(K.tabKeyScore('', 'dashboard'), 0);
});

/* ===================================================================================================================================
   THE CARDS THEMSELVES (api/_lib/claudian-cards-data.js). The engine above is tested on made-up cards; these tests hold the real ones to the
   rules written in the head of claudian-cards.js: what a card may say, who it may reach, and how a person's words find it.
   =================================================================================================================================== */
const { TAB_NOTES } = await import('../api/_lib/claudian-knowledge.js');
const AREAS = ['calls', 'defaulters', 'reports', 'legal', 'deduct', 'hr', 'admin'];
const SHORT_KEYS = new Set(['def', 'exp', 'chr', 'leo', 'par', 'dsc', 'dcc', 'hr', 'tv', 'gmo', 'opm', 'ppt', 'gps']);
/** The portal screens a phone does not show, by the label staff read ("Credit Analysts" is left out: a card says "credit analysts" for the ROLE, whose lists the phone narrows). */
/* THE ONE PORTAL SCREEN A PHONE CARD MAY NAME (handbook Part 254): Training is every field officer's OWN screen (the Mafunzo tab of HOPE Calls moved into the system), so telling a phone
   officer where it went names nothing they cannot open -- the audience of that card and of the screen is the same. Any other screen stays unnamed. */
const PHONE_MAY_NAME = { 'calls-training-feedback': 'footrain' };   // ONE card may name ONE screen: not every phone card (a second card that named Training would fail below)
const RESTRICTED_LABELS = Object.keys(TAB_NOTES).filter(id => !K.PHONE_TABS.has(id) && id !== 'credit').map(id => [id, TAB_NOTES[id][0]]);
/** A card names a screen when it writes its label: a label of several words in any case ("teams & staff"), a one-word label as it is written ("Settings", never the ordinary word "settings"). */
const names = (text, label) => (/\s/.test(label) ? text.toLowerCase().includes(label.toLowerCase()) : text.includes(label));

test('THE CARDS: every card is whole -- a unique kebab-case id of its area, known screens, a valid reach, keys a person could type, a text of the right length', () => {
  assert.ok(K.CARDS.length >= 60, 'the set is ' + K.CARDS.length + ' cards');
  const ids = new Set();
  for (const c of K.CARDS) {
    assert.match(c.id, /^[a-z]+(-[a-z0-9]+)+$/, 'id ' + c.id);
    assert.ok(!ids.has(c.id), 'duplicate id ' + c.id); ids.add(c.id);
    assert.ok(AREAS.includes(c.id.split('-')[0]), 'area of ' + c.id);
    assert.ok(Array.isArray(c.tabs), c.id + ' tabs'); for (const t of c.tabs) assert.ok(TAB_NOTES[t], c.id + ' names an unknown screen: ' + t);
    assert.equal(new Set(c.tabs).size, c.tabs.length, c.id + ' repeats a screen');
    assert.ok(['both', 'web', 'phone'].includes(c.where), c.id + ' where');
    assert.equal(typeof c.leader, 'boolean', c.id + ' leader');
    assert.ok(Array.isArray(c.keys) && c.keys.length >= 5 && c.keys.length <= 24, c.id + ' has ' + (c.keys || []).length + ' keys (five to twenty-four: a key that only one card has brings that card by itself, so every key is a trigger)');
    assert.equal(new Set(c.keys).size, c.keys.length, c.id + ' repeats a key');
    for (const k of c.keys) { assert.match(k, /^([a-z0-9]{3,16}|[a-z0-9]{1,12}(_[a-z0-9]{1,12}){1,3})$/, c.id + ' key ' + k); assert.ok(k.length >= 4 || SHORT_KEYS.has(k), c.id + ' key too short: ' + k); }
    assert.equal(typeof c.text, 'string');
    assert.ok(c.text.length >= 60 && c.text.length <= K.MAX_CARD_CHARS, c.id + ' text is ' + c.text.length + ' characters');
    assert.equal(c.text, c.text.replace(/\s+/g, ' ').trim(), c.id + ' has stray blanks');
    assert.ok(!/[<>]|&(amp|lt|gt|quot|#\d+);/.test(c.text), c.id + ' carries markup or an HTML entity');
  }
});

test('THE CARDS SAY WHAT THE SYSTEM DOES AND NOTHING ELSE: no developer\'s word, no file, no person, no customer, no number of the company or of a person', () => {
  const DEV = /\b(Part \d+|RUN-ME|CHAT\.md|HANDOFF|handbook|SQL|Supabase|Postgres|PostgREST|JSON|endpoint|migration|webhook|cron|cache|regex|async)\b|\.(m?js|html|sql|md)\b|https?:|\/api\/|`/i;
  for (const c of K.CARDS) {
    assert.ok(!DEV.test(c.text), c.id + ' speaks like a developer: ' + (c.text.match(DEV) || [''])[0]);
    assert.ok(!/\d{7,}/.test(c.text.replace(/[,\s]/g, '')) && !/\b\d{1,3}(,\d{3}){2,}\b/.test(c.text), c.id + ' carries a long number (a phone, an account, a company figure)');
    assert.ok(!/\bTZS\s*[\d,]{5,}/i.test(c.text), c.id + ' carries an amount of money');
    assert.ok(!/@|\bpassword\b|\baccess code is\b/i.test(c.text), c.id + ' touches a secret');
  }
});

test('WHAT REACHES A PHONE NAMES NO SCREEN THE PHONE DOES NOT SHOW: a card with no screens, or only the phone\'s, is sent to every officer, so it never says "Settings" or "Teams & Staff"', () => {
  const phoneReach = c => c.where !== 'web' && c.tabs.every(t => K.PHONE_TABS.has(t));
  const reach = K.CARDS.filter(phoneReach);
  assert.ok(reach.length >= 15, 'the phone is sent ' + reach.length + ' cards');
  for (const c of reach) for (const [sid, lab] of RESTRICTED_LABELS) if (PHONE_MAY_NAME[c.id] !== sid) assert.ok(!names(c.text, lab), c.id + ' (reaches the phone) names the screen "' + lab + '"');
  for (const c of K.CARDS.filter(x => x.where === 'phone')) assert.ok(c.tabs.every(t => K.PHONE_TABS.has(t)), c.id + ': a phone card about a portal screen');
  // and the engine really does hold a portal-only card back from a phone, whatever its words
  for (const c of K.CARDS.filter(x => x.tabs.some(t => !K.PHONE_TABS.has(t)))) assert.equal(K.cardAllowed(c, { source: 'call', leader: true }), false, c.id);
});

test('NO KEY IS SO COMMON THAT IT BRINGS HALF THE CARDS: a key appears in at most six cards', () => {
  const n = new Map();
  for (const c of K.CARDS) for (const k of c.keys) n.set(k, (n.get(k) || 0) + 1);
  const heavy = [...n].filter(([, v]) => v > 6);
  assert.deepEqual(heavy, [], 'keys in more than six cards: ' + JSON.stringify(heavy));
});

test('EVERY SCREEN HAS ITS WORDS, IN BOTH LANGUAGES, and they are plain lowercase words', () => {
  for (const id of Object.keys(TAB_NOTES)) {
    const k = K.TAB_KEYS[id];
    assert.ok(k && k.sw.length >= 1 && k.en.length >= 2, 'screen words of ' + id);
    for (const w of [...k.sw, ...k.en]) assert.match(w, /^[a-z0-9]{2,16}$/, id + ': ' + w);
    assert.equal(new Set([...k.sw, ...k.en]).size, k.sw.length + k.en.length, id + ' repeats a word');
  }
  assert.deepEqual(Object.keys(K.TAB_KEYS).filter(id => !TAB_NOTES[id]), [], 'words for a screen the notes do not know');
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   THE FEW NUMBERS THE SYSTEM FIXES ITSELF are held to the code: a card that says "90 days" is wrong the day the code says 60, and a card the helper
   trusts and that is wrong costs somebody a decision. Each pin reads the number out of the code's own source and out of the card's text. Everything
   else a card says is a Settings value and is not written in it (the data test above forbids a company figure).
   --------------------------------------------------------------------------------------------------------------------------------------- */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const PORTAL = src('api/_lib/portal-core.js'), CALLC = src('api/_lib/call-core.js'), IMPREST = src('api/_lib/imprest.js'), LEGALMOD = src('public/mod/legal.js');
const card = id => { const c = K.CARDS.find(x => x.id === id); assert.ok(c, 'the card ' + id); return c.text; };
const num = (re, text, what) => { const m = text.match(re); assert.ok(m, what + ' in ' + text.slice(0, 60)); return Number(m[1].replace(/,/g, '')); };

test('THE NUMBERS A CARD STATES ARE THE CODE\'S OWN: the demand notice\'s D.C, the fine\'s rates, grace and rounding, the leave cap, the imprest photos, the phones at once, the code lengths, the search lengths', () => {
  // the demand notice and its fine
  const minDc = num(/const LEGAL_MIN_DC = (\d+);/, PORTAL, 'LEGAL_MIN_DC');
  assert.match(card('legal-cannot-issue'), new RegExp('D\\.C of ' + minDc + ' or more|D\\.C ' + minDc + '\\b|at least ' + minDc + '\\b|' + minDc + ' or more|\\b' + minDc + ' DC'), 'the D.C minimum');
  assert.match(PORTAL, /const legalDcWaived_ = d => \{ const p = dsParts\(dsOf\(d\)\); return !!p && p\.paid === 11 && p\.target === 12; \};/, 'the D.S 11-12 waiver, as the card describes it');
  assert.match(card('legal-cannot-issue'), /11-12/);
  const grace = num(/const LEGAL_GRACE_DAYS = (\d+);/, PORTAL, 'LEGAL_GRACE_DAYS');
  assert.match(card('legal-fine'), new RegExp('\\b' + grace + ' days'));
  assert.match(PORTAL, /disbYear <= 2024 \? 0\.02 : 0\.05/); assert.match(card('legal-fine'), /2%/); assert.match(card('legal-fine'), /5%/); assert.match(card('legal-fine'), /2024/);
  assert.match(PORTAL, /function roundUp500/); assert.match(card('legal-fine'), /\b500\b/); assert.match(card('legal-total-demand'), /\b500\b/);
  assert.equal(num(/noticeDays\) \|\| (\d+)\)/, PORTAL, 'default notice days'), 7); assert.match(card('legal-issue-steps'), /\(?7 by default|7 by default/);
  // searches
  assert.match(PORTAL, /Type at least 3 characters — a REF#, a name, or a phone number/); assert.match(PORTAL, /digits\.length >= 7\) clauses\.push\('contact\.ilike/);
  assert.match(card('legal-issue-steps'), /at least 3 characters; a phone needs 7 digits/);
  assert.equal(num(/const FIND_MIN_CHARS = (\d+)[,;]/, CALLC, 'FIND_MIN_CHARS'), 3); assert.match(card('calls-search-book'), /from 3 characters/);
  // leave, imprest, phones
  assert.match(PORTAL, /if \(days > 90\) throw badRequest\('Siku nyingi sana kwa ombi moja/); assert.match(card('hr-leave-rules'), /at most 90 days/);
  assert.equal(num(/const IMP_PHOTO_MAX = (\d+);/, IMPREST, 'IMP_PHOTO_MAX'), 3); assert.match(card('hr-imprest-retire'), /1 to 3 receipt photos/);
  assert.equal(num(/const DEVICE_MAX_BATCH = (\d+);/, PORTAL, 'DEVICE_MAX_BATCH'), 500); assert.match(card('hr-device-lock'), /up to 500/);
  assert.equal(num(/LEAVE_DAYS_DEFAULT = (\d+);/, PORTAL, 'LEAVE_DAYS_DEFAULT'), 26);
  // the codes of Settings
  assert.match(PORTAL, /if \(newCode\.length < 6\)/); assert.match(card('admin-access-codes'), /\(6\+ letters or digits\)/);
  assert.match(PORTAL, /codeKeyOf\(code\)\.length < 4/); assert.match(card('admin-team-code-handsets'), /needs 4\+ letters or digits/);
  // the phone's minimum seconds, as the glossary and the answers say it
  assert.equal(num(/export const CALL_MIN_SECS_DEFAULT = (\d+);/, src('api/_lib/reached.js'), 'CALL_MIN_SECS_DEFAULT'), 5);
  // the two figures of the earners' card and the Legal tab, as the screens print them
  assert.match(LEGALMOD, /Recovered|Imerejeshwa/);
});

import { RECOMM_WINDOW_DAYS, RECOMM_BOXES_MAX, RECOMM_DEFAULT_BOXES } from '../api/_lib/recommendations.js';
import { findWords } from './staff-words.mjs';
import { FAQ as READY } from '../api/_lib/claudian-faq.js';
test('THE RECOMMENDATIONS TEACHING STATES THE CODE\'S OWN NUMBERS: the days the Training needs reach back, the most boxes of the Settings line, the twelve boxes a book starts with (handbook Part 265)', () => {
  const ready = id => { const e = READY.find(x => x.id === id); assert.ok(e, 'the ready answer ' + id); return e; };
  assert.equal(RECOMM_WINDOW_DAYS, 90); assert.equal(RECOMM_BOXES_MAX, 30); assert.equal(RECOMM_DEFAULT_BOXES.length, 12);
  assert.match(card('hr-recomm-log'), new RegExp('over ' + RECOMM_WINDOW_DAYS + ' days'), 'the card says how far back the Training needs reach');
  assert.match(card('admin-recomm-boxes'), new RegExp('up to ' + RECOMM_BOXES_MAX + '\\)'), 'the card says how many boxes the line may hold');
  assert.match(card('admin-recomm-boxes'), /the twelve built-in boxes/, 'the card says what a blank line gives');
  assert.match(ready('recomm-needs').en.a, new RegExp('last ' + RECOMM_WINDOW_DAYS + ' days')); assert.match(ready('recomm-needs').sw.a, new RegExp('siku ' + RECOMM_WINDOW_DAYS + '\\b'));
  // the Settings key the card is about, as the code names it, and the screen's own word for the group
  const ADMINJS = src('public/mod/admin.js'), RECOMMJS = src('api/_lib/recommendations.js');
  assert.match(RECOMMJS, /RECOMM_WEAKNESSES_KEY = 'RECOMMENDATION_WEAKNESSES'/); assert.match(ADMINJS, /key:'RECOMMENDATION_WEAKNESSES'/);
  assert.match(card('admin-recomm-boxes'), /group Recommendations,/); assert.match(ADMINJS, /title:'Mapendekezo \/ Recommendations'/);   // the card names it as an English screen does (Part 348)
  // a staff is never told of the write-off by what is taught here (the order of 30 Nov 2026)
  for (const text of [card('hr-recomm-log'), card('admin-recomm-boxes'), ...['recomm-log', 'recomm-needs'].flatMap(id => [ready(id).sw.q, ready(id).sw.a, ready(id).en.q, ready(id).en.a])]) {
    assert.deepEqual(findWords(text), [], 'a word of the write-off in the Recommendations teaching: ' + text.slice(0, 60));
  }
});

import { WATCH_WEEKS_DEFAULT, WATCH_WEEKS_MIN, WATCH_WEEKS_MAX, WATCH_MIN_MEASURED, WATCH_BARS_KEY, WATCH_WEEKS_KEY } from '../api/_lib/watch.js';
test('THE PERFORMANCE WATCH TEACHING STATES THE CODE\'S OWN NUMBERS AND WORDS: the weeks looked at, the two measured weeks a flag needs, the Settings group, the flag words, and it reaches the holders of Hope Admin alone (handbook Part 266)', () => {
  const ready = id => { const e = READY.find(x => x.id === id); assert.ok(e, 'the ready answer ' + id); return e; };
  assert.equal(WATCH_WEEKS_DEFAULT, 4); assert.equal(WATCH_WEEKS_MIN, 2); assert.equal(WATCH_WEEKS_MAX, 8); assert.equal(WATCH_MIN_MEASURED, 2);
  assert.match(card('admin-performance-watch'), new RegExp('\\(' + WATCH_WEEKS_DEFAULT + '; ' + WATCH_WEEKS_MIN + ' to ' + WATCH_WEEKS_MAX + ' in Settings\\)'), 'the card says the four weeks and the two to eight');
  assert.match(card('admin-performance-watch'), /at least two/, 'the card says the weeks a flag needs');
  assert.match(ready('watch-read').en.a, new RegExp('\\(' + WATCH_WEEKS_DEFAULT + ', or ' + WATCH_WEEKS_MIN + ' to ' + WATCH_WEEKS_MAX + ' in Settings\\)'));
  assert.match(ready('watch-read').sw.a, new RegExp('\\(' + WATCH_WEEKS_DEFAULT + ', au ' + WATCH_WEEKS_MIN + ' hadi ' + WATCH_WEEKS_MAX + ' kwenye Settings\\)'));
  assert.match(ready('watch-flag').en.a, /at least two/); assert.match(ready('watch-flag').sw.a, /wiki mbili au zaidi/);
  // the Settings rows and the group's title, as the Settings screen names them
  const ADMINJS = src('public/mod/admin.js'), HOAJS = src('public/mod/hopeadmin.js');
  assert.equal(WATCH_BARS_KEY, 'WATCH_BARS'); assert.equal(WATCH_WEEKS_KEY, 'WATCH_WEEKS');
  assert.match(ADMINJS, /title:'Ufuatiliaji wa utendaji \/ Performance watch'/);
  assert.match(card('admin-performance-watch'), /Settings \(Performance watch\)/); assert.match(ready('watch-flag').en.a, /Settings, Performance watch/); assert.match(ready('watch-flag').sw.a, /Settings, Ufuatiliaji wa utendaji/);
  // the flag words the page prints for a leader and for an officer
  assert.match(HOAJS, /Onyo \/ Warning/); assert.match(HOAJS, /Apendekezwa kuachishwa kazi \/ Recommended: termination/);
  assert.match(ready('watch-flag').en.a, /a leader reads Warning, an officer Recommended: termination/);
  assert.match(ready('watch-flag').sw.a, /kiongozi anaonyesha Onyo, afisa Apendekezwa kuachishwa kazi/);
  // and the card's own button and heading, as the page draws them
  assert.match(HOAJS, /Ufuatiliaji wa utendaji \/ Performance watch/);
  // it is for the holders of Hope Admin alone (privacy as mechanism): never a phone, never another screen's holder
  for (const id of ['admin-performance-watch']) {
    const c = K.CARDS.find(x => x.id === id);
    assert.deepEqual(c.tabs, ['hopeadmin']); assert.equal(c.where, 'web');
    assert.equal(K.cardAllowed(c, { source: 'portal', allTabs: false, tabs: ['dashboard', 'weekly'], leader: false }), false, 'a person without Hope Admin is not sent it');
    assert.equal(K.cardAllowed(c, { source: 'portal', allTabs: false, tabs: ['hopeadmin'], leader: false }), true);
    assert.equal(K.cardAllowed(c, { source: 'call', allTabs: false, tabs: [], leader: true }), false, 'the phone is never sent it');
  }
  for (const id of ['watch-read', 'watch-flag']) assert.deepEqual(ready(id).tabs, ['hopeadmin'], id);
  // no figure of the owner's is suggested for a bar, and no word of the write-off is taught
  for (const text of [card('admin-performance-watch'), ...['watch-read', 'watch-flag'].flatMap(id => [ready(id).sw.q, ready(id).sw.a, ready(id).en.q, ready(id).en.a])]) {
    assert.deepEqual(findWords(text), [], 'a word of the write-off in the Performance watch teaching: ' + text.slice(0, 60));
    assert.ok(!/=\s*\d/.test(text), 'a number is suggested for a bar: ' + text.slice(0, 60));
  }
});

import { PROMO_SCALE_KEY, PROMO_SCALE_DEFAULT, PROMO_SCALE_MIN, PROMO_SCALE_MAX, PROMO_OUTCOMES } from '../api/_lib/promotion.js';
import { faqAllowed } from '../api/_lib/claudian-faq.js';
test('THE PROMOTION TEACHING STATES THE CODE\'S OWN NUMBERS AND WORDS: the scale and where it is typed, the buttons and the four ways to close, one open case a person, and who is told what (handbook Part 267)', () => {
  const ready = id => { const e = READY.find(x => x.id === id); assert.ok(e, 'the ready answer ' + id); return e; };
  // the scale: the Settings key, its group's title, the default and the limits, in the card and in both languages of the answer that reads
  assert.equal(PROMO_SCALE_KEY, 'PROMOTION_SCALE'); assert.equal(PROMO_SCALE_DEFAULT, 5); assert.equal(PROMO_SCALE_MIN, 2); assert.equal(PROMO_SCALE_MAX, 10);
  const ADMINJS = src('public/mod/admin.js'), HOAJS = src('public/mod/hopeadmin.js'), PROMOJS = src('public/mod/promo.js'), SQL = src('db/RUN-ME-129-promotion-cases.sql');
  assert.match(ADMINJS, /title:'Mapendekezo ya kupandishwa cheo \/ Promotion recommendations'/); assert.ok(ADMINJS.includes("'" + PROMO_SCALE_KEY + "'") || ADMINJS.includes('"' + PROMO_SCALE_KEY + '"'), 'the Settings group holds the scale line');
  assert.match(card('admin-promotion-cases'), new RegExp('\\(Settings; ' + PROMO_SCALE_DEFAULT + ' if blank\\)'));
  assert.match(ready('promo-read').en.a, new RegExp('\\(Settings, Promotion recommendations; ' + PROMO_SCALE_MIN + ' to ' + PROMO_SCALE_MAX + ', ' + PROMO_SCALE_DEFAULT + ' if blank\\)'));
  assert.match(ready('promo-read').sw.a, new RegExp('\\(Settings, Mapendekezo ya kupandishwa cheo; ' + PROMO_SCALE_MIN + ' hadi ' + PROMO_SCALE_MAX + ', ' + PROMO_SCALE_DEFAULT + ' ukiacha wazi\\)'));
  // the card's title and the buttons, as the page draws them
  assert.match(HOAJS, /Mapendekezo ya kupandishwa cheo \/ Promotion recommendations/); assert.match(HOAJS, /Kesi mpya \/ New case/); assert.match(HOAJS, /Fungua kesi \/ Open the case/);
  assert.match(ready('promo-open').en.a, /Promotion recommendations card: press its button, then New case/); assert.match(ready('promo-open').en.a, /Open the case/);
  assert.match(ready('promo-open').sw.a, /Mapendekezo ya kupandishwa cheo: bonyeza kitufe chake, kisha Kesi mpya/); assert.match(ready('promo-open').sw.a, /Fungua kesi/);
  assert.match(PROMOJS, /Hifadhi \/ Save/); assert.match(ready('promo-rate').en.a, /and Save\./); assert.match(ready('promo-rate').sw.a, /kisha Hifadhi\./);
  // the four ways to close, in the order the code holds them and as the page names them
  assert.deepEqual(PROMO_OUTCOMES, ['recommended', 'not_yet', 'no', 'withdrawn']);
  for (const w of ['Inapendekezwa / Recommended', 'Bado / Not yet', 'Hapana / No', 'Imeondolewa / Withdrawn']) assert.ok(HOAJS.includes(w), 'the page names the outcome ' + w);
  assert.match(ready('promo-read').en.a, /Close the case with Recommended, Not yet, No or Withdrawn\./); assert.match(ready('promo-read').sw.a, /Funga kesi kwa Inapendekezwa, Bado, Hapana au Imeondolewa\./);
  // one open case a person: the database's own unique index and the words
  assert.match(SQL, /create unique index if not exists promotion_cases_one_open on public\.promotion_cases \(staff_id\) where status = 'open'/);
  assert.match(ready('promo-open').en.a, /A person has one open case at a time\./); assert.match(ready('promo-open').sw.a, /Mtu mmoja ana kesi moja wazi\./);
  // it promotes nobody, in every text that says what it does
  assert.match(card('admin-promotion-cases'), /It promotes nobody and changes no pay, points or access\./); assert.match(card('admin-promotion-asked'), /It changes nobody's role, pay, points or access\./);
  assert.match(ready('promo-open').en.a, /It promotes nobody: the role is changed on the access code in Settings\./); assert.match(ready('promo-open').sw.a, /Haimpandishi mtu: cheo kinabadilishwa Settings\./);
  assert.match(ready('promo-rate').en.a, /nobody is promoted, no pay, points or access change/); assert.match(ready('promo-rate').sw.a, /hakuna anayepandishwa wala malipo, pointi au ruhusa kubadilika/);
  // the asked person is never asked about themselves, and the others do not see the rating
  assert.match(card('admin-promotion-asked'), /You are never asked about yourself\./); assert.match(ready('promo-rate').en.a, /You are never asked about yourself\./); assert.match(ready('promo-rate').sw.a, /Hutaulizwa kuhusu wewe mwenyewe\./);
  assert.match(ready('promo-rate').en.a, /the others who are asked do not see your rating/); assert.match(ready('promo-rate').sw.a, /wengine wanaoulizwa hawaoni kiwango chako/);
  // who is sent what: the Hope Admin card to its holders alone, the asked person's card to every portal user and no phone, the ready answers the same
  const cases = K.CARDS.find(x => x.id === 'admin-promotion-cases'), asked = K.CARDS.find(x => x.id === 'admin-promotion-asked');
  const phoneLeader = { source: 'call', allTabs: false, tabs: [], leader: true }, phoneOfficer = { source: 'call', allTabs: false, tabs: [], leader: false };
  const plain = { source: 'portal', allTabs: false, tabs: [], leader: false }, holder = { source: 'portal', allTabs: false, tabs: ['hopeadmin'], leader: false }, admin = { source: 'portal', allTabs: true, tabs: [], leader: false };
  assert.deepEqual(cases.tabs, ['hopeadmin']); assert.equal(cases.where, 'web'); assert.deepEqual(asked.tabs, []); assert.equal(asked.where, 'web');
  assert.equal(K.cardAllowed(cases, plain), false, 'a person without Hope Admin is not sent the card that reads the ratings'); assert.equal(K.cardAllowed(cases, holder), true); assert.equal(K.cardAllowed(cases, admin), true);
  assert.equal(K.cardAllowed(asked, plain), true, 'every signed-in portal user may be asked'); assert.equal(K.cardAllowed(asked, holder), true);
  for (const c of [cases, asked]) for (const s of [phoneLeader, phoneOfficer]) assert.equal(K.cardAllowed(c, s), false, 'the phone is never sent ' + c.id);
  for (const id of ['promo-open', 'promo-read']) { assert.deepEqual(ready(id).tabs, ['hopeadmin'], id); assert.ok(!ready(id).any && !ready(id).portal && !ready(id).call, id + ' says who it is for once'); }
  assert.equal(ready('promo-rate').portal, true); assert.ok(!ready('promo-rate').any && !ready('promo-rate').call && !(ready('promo-rate').tabs && ready('promo-rate').tabs.length), 'promo-rate says who it is for once: the portal');
  assert.equal(faqAllowed(ready('promo-rate'), plain), true); assert.equal(faqAllowed(ready('promo-rate'), holder), true);
  assert.equal(faqAllowed(ready('promo-rate'), phoneOfficer), false, 'the phone has no bell item to explain'); assert.equal(faqAllowed(ready('promo-rate'), phoneLeader), false);
  for (const id of ['promo-open', 'promo-read']) { assert.equal(faqAllowed(ready(id), plain), false, id + ' is not for a person without Hope Admin'); assert.equal(faqAllowed(ready(id), holder), true); assert.equal(faqAllowed(ready(id), phoneLeader), false); }
  // no word of the write-off is taught, and no figure is suggested for the scale beyond the code's own
  for (const text of [card('admin-promotion-cases'), card('admin-promotion-asked'), ...['promo-open', 'promo-read', 'promo-rate'].flatMap(id => [ready(id).sw.q, ready(id).sw.a, ready(id).en.q, ready(id).en.a])]) {
    assert.deepEqual(findWords(text), [], 'a word of the write-off in the promotion teaching: ' + text.slice(0, 60));
  }
});

test('THE COMMISSION DATES TEACHING STATES THE CODE\'S OWN LONGEST WINDOW (handbook Part 323)', () => {
  const max = num(/const COMMISSION_MAX_DAYS = (\d+);/, PORTAL, 'COMMISSION_MAX_DAYS');
  const ready = READY.find(x => x.id === 'commission-dates');
  assert.ok(ready, 'the ready answer commission-dates');
  assert.match(card('reports-commission-dates'), new RegExp('than ' + max + ' days is cut to the ' + max + ' days before the end date'));
  assert.match(ready.en.a, new RegExp('window is ' + max + ' days'));
  assert.match(ready.sw.a, new RegExp('siku ' + max + '\\b'));
  for (const text of [card('reports-commission-dates'), ready.sw.q, ready.sw.a, ready.en.q, ready.en.a]) {
    assert.deepEqual(findWords(text), [], 'a word of the write-off in the commission dates teaching');
  }
});

test('THE TOP 50 TEACHING STATES THE CODE\'S OWN NUMBER AND THE PAGE\'S OWN WORDS, and it reaches the holders of Hope Admin alone (handbook Part 327)', () => {
  const size = num(/const HOPEADMIN_LEADERBOARD_SIZE = (\d+);/, PORTAL, 'HOPEADMIN_LEADERBOARD_SIZE');
  const HOAJS = src('public/mod/hopeadmin.js');
  const top = K.CARDS.find(x => x.id === 'admin-top50-field-officers'), entry = READY.find(x => x.id === 'top-fifty-read');
  assert.ok(top, 'the card admin-top50-field-officers'); assert.ok(entry, 'the ready answer top-fifty-read');
  const texts = [top.text, entry.sw.a, entry.en.a];
  // the list's size is the code's, in the card's name and in its sentence
  assert.match(top.text, new RegExp('Top ' + size + ' Field Officers card lists the ' + size + ' people'));
  assert.match(entry.en.a, new RegExp('Top ' + size + ' Field Officers: the ' + size + ' people')); assert.match(entry.sw.a, new RegExp('Top ' + size + ' Maafisa wa Shambani: watu ' + size + ' '));
  assert.ok(HOAJS.includes('Top ' + size + ' Maafisa wa Shambani / Top ' + size + ' Field Officers'), 'the page names the card so');
  // the two columns are named as the page draws them: ONE list of headings on the page (HOA_LB_HEADS_), read here
  const heads = /var HOA_LB_HEADS_ = \{([^}]*)\}/.exec(HOAJS);
  assert.ok(heads, 'the page keeps its headings in one list');
  const head = k => { const m = new RegExp('\\b' + k + ": '([^']*)'").exec(heads[1]); assert.ok(m, 'the heading ' + k); return m[1]; };
  assert.equal(head('team'), 'Team'); assert.equal(head('zone'), 'Zone - GMO');
  for (const t of texts) { assert.ok(t.includes(head('zone') + ' '), 'names the ' + head('zone') + ' column: ' + t.slice(0, 50)); assert.match(t, /\bTeam (is|ni) /, 'names the Team column'); }
  // what the two cells hold is what the server writes: the role for a leader, HQ for a code over every team that no team names, nothing guessed
  assert.match(PORTAL, /if \(mine\.length && z\.zoneAll\) return \{ teamOrRole, zoneGmo: 'HQ' \};/, 'the head office is written HQ by the server');
  assert.match(top.text, /Team is the team, or a leader's role\./); assert.match(top.text, /HQ for a code over every team that no team names, a dash if unknown\./);
  assert.match(entry.en.a, /for a leader it is their role/); assert.match(entry.en.a, /HQ for a code over every team that no team names, a dash when it is not known/);
  assert.match(entry.sw.a, /kwa kiongozi ni cheo chake/); assert.match(entry.sw.a, /HQ kwa msimbo wa timu zote ambao hautajwi na timu yoyote, dashi pasipojulikana/);
  // what Reach counts is the call boards' one definition, said the same way in all three
  assert.match(top.text, /portfolio numbers spoken to, each once a day/); assert.match(entry.en.a, /portfolio numbers spoken to, each once a day/); assert.match(entry.sw.a, /namba za portfolio walizoongea nazo, kila moja mara moja kwa siku/);
  // who is sent it: the holders of Hope Admin and nobody else, never a phone
  const phoneLeader = { source: 'call', allTabs: false, tabs: [], leader: true }, plain = { source: 'portal', allTabs: false, tabs: ['dashboard', 'calls'], leader: false };
  const holder = { source: 'portal', allTabs: false, tabs: ['hopeadmin'], leader: false }, admin = { source: 'portal', allTabs: true, tabs: [], leader: false };
  assert.deepEqual(top.tabs, ['hopeadmin']); assert.equal(top.where, 'web'); assert.deepEqual(entry.tabs, ['hopeadmin']);
  assert.ok(!entry.any && !entry.portal && !entry.call, 'the ready answer says who it is for once');
  assert.equal(K.cardAllowed(top, plain), false, 'a person without Hope Admin is not sent the card'); assert.equal(K.cardAllowed(top, holder), true); assert.equal(K.cardAllowed(top, admin), true);
  assert.equal(K.cardAllowed(top, phoneLeader), false, 'the phone is never sent it');
  assert.equal(faqAllowed(entry, plain), false); assert.equal(faqAllowed(entry, holder), true); assert.equal(faqAllowed(entry, phoneLeader), false);
  // the card finds itself from the words on the screen, for a holder; and a person without the screen gets nothing of it from the same words
  for (const q of ['top 50', 'what is the Zone - GMO column', 'top 50 ya wiki hii']) {
    assert.ok(K.pickCards(holder, q).some(c => c.id === 'admin-top50-field-officers'), q);
    assert.ok(!K.pickCards(plain, q).some(c => c.id === 'admin-top50-field-officers'), 'not for a person without Hope Admin: ' + q);
  }
  // no figure of a person, no name, and not a word of the write-off
  for (const text of [...texts, entry.sw.q, entry.en.q]) {
    assert.deepEqual(findWords(text), [], 'a word of the write-off in the Top 50 teaching: ' + text.slice(0, 60));
    assert.ok(!/TZS|\d{3,}/.test(text), 'a figure in the Top 50 teaching: ' + text.slice(0, 60));
  }
});

import { faqMatch as faqMatchSorter } from '../api/_lib/claudian-match.js';
test('THE TOP 50 ROLE SORTER TEACHING SAYS WHAT THE PAGE AND THE SERVER DO, and it reaches the holders of Hope Admin alone (handbook Part 330)', () => {
  const size = num(/const HOPEADMIN_LEADERBOARD_SIZE = (\d+);/, PORTAL, 'HOPEADMIN_LEADERBOARD_SIZE');
  const HOAJS = src('public/mod/hopeadmin.js'), AUTH = src('api/_lib/auth.js');
  const card = K.CARDS.find(x => x.id === 'admin-top50-role-sorter'), entry = READY.find(x => x.id === 'top-fifty-role');
  assert.ok(card, 'the card admin-top50-role-sorter'); assert.ok(entry, 'the ready answer top-fifty-role');
  const texts = [card.text, entry.sw.a, entry.en.a];
  // the list's size is the code's, and a role's list is that role's own
  assert.match(card.text, new RegExp('Top ' + size + " Field Officers card the Role dropdown after the title shows one role's own top " + size + ', ranked among that role only, from 1\\.'));
  assert.match(entry.en.a, new RegExp('Top ' + size + ' Field Officers: .* the top ' + size + ' of that role only, ranked among themselves from number 1\\.'));
  assert.match(entry.sw.a, new RegExp('Top ' + size + ' Maafisa wa Shambani: .* ' + size + ' bora wa cheo hicho tu, wakipangwa wao kwa wao kuanzia namba 1\\.'));
  // ... which is what the server does: the role's names are taken from the WHOLE week and only then cut at the size
  assert.match(PORTAL, /const of = want \? week\.everyone\.filter\(e => e\.key === want\) : week\.everyone;\s*\n\s*return \{ ok: true, pf: true, rows: of\.slice\(0, HOPEADMIN_LEADERBOARD_SIZE\)/, 'the cut comes after the role');
  // the dropdown is named as the page labels it, stands after the title, and its first choice is the page's own words
  assert.ok(HOAJS.includes('<label for="hoaLbRole">Cheo / Role</label>'), 'the page labels the dropdown Cheo / Role');
  assert.ok(HOAJS.includes("Vyeo vyote / All roles"), 'the page\'s first choice');
  assert.match(HOAJS, /\+ '<h3 style="margin:0;font-size:14px">' \+ HOA_LB_TITLE_ \+ '<\/h3>';\s*\n\s*if \(d && \(roles \|\| chosen\)\) \{/, 'the dropdown is drawn after the title');
  assert.match(entry.en.a, /the Role dropdown stands right after the title\. "All roles" is the usual list\./);
  assert.match(entry.sw.a, /kisanduku cha Cheo kiko mara baada ya kichwa\. "Vyeo vyote" ni orodha ya kawaida\./);
  assert.match(card.text, /All roles is the list as before\./);
  // an officer is filed under the one word the system has for a team's sign-in
  const fo = /export const FIELD_OFFICER_ROLE = '([^']+)';/.exec(AUTH);
  assert.ok(fo, 'the one word for a field officer'); assert.equal(fo[1], 'FIELD OFFICER');
  assert.match(PORTAL, /const lbSortKey_ = who => \(who\.leader \? \(lbRoleKey_\(who\.role\) \|\| LB_ROLE_NONE\) : FIELD_OFFICER_ROLE\);/);
  assert.match(card.text, new RegExp("A phone on a team's code counts as " + fo[1] + '\\.')); assert.match(entry.en.a, new RegExp("A phone on a team's code counts as " + fo[1] + '\\.'));
  assert.match(entry.sw.a, new RegExp('Simu ya msimbo wa timu huhesabiwa ' + fo[1] + '\\.'));
  // the arrows keep the role, the files follow it, and a new visit starts on every role: each is the page's own line
  assert.match(HOAJS, /if \(HOA_LB_\.role\) ask\.role = HOA_LB_\.role;/, 'every week asked for carries the role');
  assert.match(HOAJS, /\+ \(role \? ' \\u2014 cheo \/ role: ' \+ role : ''\),/, 'the file says which role');
  assert.match(HOAJS, /HOA_LB_\.week = null; HOA_LB_\.thisWeek = null; HOA_LB_\.role = ''; HOA_LB_\.roleLabel = '';/, 'a visit starts on every role');
  assert.match(card.text, /Week arrows keep the role; Excel and CSV follow it; reopening the tab resets it\./);
  assert.match(entry.en.a, /The week arrows keep the role, Excel and CSV follow it, and opening the tab again goes back to all roles\./);
  assert.match(entry.sw.a, /Mishale ya wiki hubaki na cheo hicho, Excel na CSV hufuata, na ukifungua tab upya hurudi vyeo vyote\./);
  // who is sent it: the holders of Hope Admin and nobody else, never a phone
  const phoneLeader = { source: 'call', allTabs: false, tabs: [], leader: true }, plain = { source: 'portal', allTabs: false, tabs: ['dashboard', 'calls'], leader: false };
  const holder = { source: 'portal', allTabs: false, tabs: ['hopeadmin'], leader: false }, admin = { source: 'portal', allTabs: true, tabs: [], leader: false };
  assert.deepEqual(card.tabs, ['hopeadmin']); assert.equal(card.where, 'web'); assert.deepEqual(entry.tabs, ['hopeadmin']);
  assert.ok(!entry.any && !entry.portal && !entry.call, 'the ready answer says who it is for once');
  assert.equal(K.cardAllowed(card, plain), false); assert.equal(K.cardAllowed(card, holder), true); assert.equal(K.cardAllowed(card, admin), true); assert.equal(K.cardAllowed(card, phoneLeader), false);
  assert.equal(faqAllowed(entry, plain), false); assert.equal(faqAllowed(entry, holder), true); assert.equal(faqAllowed(entry, phoneLeader), false);
  // the card finds itself from the words a holder would type, beside the Top 50's own card; a person without the screen gets neither from the same words
  for (const q of ['role sorter ya top 50', 'what does the role dropdown on the top 50 do', 'naweza kuona top 50 ya mameneja tu', 'does the Excel of the top 50 follow the role I chose']) {
    const got = K.pickCards(holder, q).map(c => c.id);
    assert.ok(got.includes('admin-top50-role-sorter'), q + ': ' + got.join(', ')); assert.ok(got.includes('admin-top50-field-officers'), 'the Top 50\'s own card goes with it: ' + q);
    assert.deepEqual(K.pickCards(plain, q).filter(c => /^admin-top50/.test(c.id)), [], 'not for a person without Hope Admin: ' + q);
    assert.deepEqual(K.pickCards(phoneLeader, q).filter(c => /^admin-top50/.test(c.id)), [], 'never on the phone: ' + q);
  }
  // with the AI off: the ready answer's own two questions are answered by it, and the Top 50's older answer still answers its own
  for (const l of ['sw', 'en']) {
    const m = faqMatchSorter(holder, entry[l].q);
    assert.equal(m && m.best && m.best.id, 'top-fifty-role', l + ': ' + JSON.stringify(m && { best: m.best && m.best.id, near: (m.near || []).map(x => x.id) }));
    const old = READY.find(x => x.id === 'top-fifty-read'), mo = faqMatchSorter(holder, old[l].q);
    assert.equal(mo && mo.best && mo.best.id, 'top-fifty-read', 'the older answer still answers its own question: ' + l);
    const no = faqMatchSorter(plain, entry[l].q);
    assert.ok(!(no.best && /^top-fifty/.test(no.best.id)) && !(no.near || []).some(x => /^top-fifty/.test(x.id)), 'a person without Hope Admin is neither answered from it nor offered it');
  }
  // no figure of a person, no name, and not a word of the write-off
  for (const text of [...texts, entry.sw.q, entry.en.q]) {
    assert.deepEqual(findWords(text), [], 'a word of the write-off in the sorter\'s teaching: ' + text.slice(0, 60));
    assert.ok(!/TZS|\d{3,}/.test(text), 'a figure in the sorter\'s teaching: ' + text.slice(0, 60));
  }
});

import { ONBOARDING_STARTS as ONB_STARTS, onboardingDeadline as onbDeadline, onboardingState as onbState } from '../api/_lib/onboarding.js';
import { STAFF_WORDS as WRITEOFF_WORDS } from './staff-words.mjs';
test('THE ACCOMMODATION SUPERVISING VIEW AND THE WITHHELD WEEK: the teaching says what the page and the server do, and each part reaches the people it is about (handbook Part 331)', () => {
  const ACCOMJS = src('public/mod/accom.js'), APPHTML = src('public/app.html');
  const sup = K.CARDS.find(x => x.id === 'hr-accommodation-supervise'), held = K.CARDS.find(x => x.id === 'hr-accommodation-withheld');
  const rSup = READY.find(x => x.id === 'accom-supervise'), rHeld = READY.find(x => x.id === 'accom-withheld');
  assert.ok(sup && held, 'the two cards'); assert.ok(rSup && rHeld, 'the two ready answers');

  // WHO IS SHOWN EVERYBODY: a person who is not enrolled and may open Finance's list. The page asks its own gate of the report's screen, the screen rides on either tick,
  // and the server's gate on the report names the same two ticks: the card is sent to exactly those holders.
  assert.match(ACCOMJS, /if \(d\.enrolled\) \{\s*\n\s*accomNoList_\(\);[\s\S]{0,400}?accomCardBody_\(d\)[\s\S]{0,60}?return;\s*\n\s*\}\s*\n\s*if \(!allowed\('accomrep'\)\) \{/, 'an enrolled leader keeps their own card; then the page asks who may open the report');
  assert.match(APPHTML, /\{ id:'accomrep',\s+div:'mgmt', pane:'grp_bonus', tabs:\['accomrep', 'pointsrep'\],/, 'the report\'s screen rides on either tick');
  assert.ok(APPHTML.includes("if (S.me.role === 'ADMIN') return true;"), 'the admin always');
  const gate = /accommodationReport: \[([^\]]+)\]/.exec(PORTAL);
  assert.ok(gate, 'the server\'s gate on the report');
  assert.deepEqual(gate[1].split(',').map(x => x.trim().replace(/'/g, '')), sup.tabs, 'the card goes to the holders the server answers');
  assert.deepEqual(sup.tabs, ['accomrep', 'pointsrep']); assert.deepEqual(rSup.tabs, sup.tabs);
  assert.match(sup.text, /a person who is not enrolled and holds the Accommodation or Points report \(the admin always\) sees every enrolled leader/);
  assert.match(rSup.en.a, /If you are not enrolled and hold the Accommodation or Points report \(the admin always\), the Accommodation tab shows you every enrolled leader/);
  assert.match(rSup.sw.a, /Kama hujaandikishwa na una Ripoti ya malazi au ya pointi \(admin siku zote\), tab ya Malazi inakuonyesha kila kiongozi aliyeandikishwa/);
  assert.ok(ACCOMJS.includes("You supervise: here is every enrolled leader, for the last full week (the same one their own cards show), by the same figures as Finance\\'s list."), 'the page\'s own sentence');

  // THE LAST FULL WEEK BY FINANCE'S LIST'S OWN ROWS: the page asks for the report with no week, the server reads no week as last full week, the leader's own tab judges
  // the same week, and the list is drawn from the report's rows as they came
  assert.ok(ACCOMJS.includes("return Promise.all([srv('accommodationReport', {}), srv('accommodationBenchGet', {})]).then(function(a){ accomWatchDraw_(d, a[0] || {}, a[1] || {}); });"), 'the report is asked with no week, beside the benchmarks');
  assert.ok(ACCOMJS.includes("return Promise.all([srv('accommodationMine', {}), modLoad_('bonus')]).then(function(both){"), 'the shared file of the three screens (their words and the role sorter, Parts 338 and 340) is fetched beside the tab\'s own first request, on every road of the tab');
  assert.match(PORTAL, /const lastFull = accomWeekOf\(nowMs\), thisWeek = weekMondayKey\(nowMs\);\s*\n\s*const asked = String\(\(args && args\.weekOf\) \|\| ''\)\.trim\(\);\s*\n[^\n]*\? weekMondayKey\(Date\.parse\(asked \+ 'T09:00:00Z'\)\) : lastFull;/, 'no week asked is last full week');
  assert.match(PORTAL, /async function accommodationMine\(db, user, args, nowMs\) \{[\s\S]{0,700}?const week = accomWeekOf\(nowMs\);/, 'the leader\'s own tab judges that same week');
  assert.match(ACCOMJS, /S\.rows = rows;\s*\n\s*S\.cols = accomCols_\(\);/, 'the list is the report\'s own rows');
  assert.match(sup.text, /the last full week by Finance's list's own rows, each role's benchmark, and a tap opens that leader's own card\./);
  assert.match(rSup.en.a, /the last full week by the same figures as Finance's list, each role's benchmark, and a tap on a row opens the very card that leader reads\./);
  assert.match(rSup.sw.a, /wiki iliyopita kamili kwa takwimu zile zile za orodha ya Fedha, kiwango cha kila wadhifa, na ukigusa safu unaona kadi ile ile anayoiona kiongozi huyo\./);

  // A TAP OPENS THAT LEADER'S OWN CARD: one builder draws the leader's tab and the supervising drawer
  assert.match(ACCOMJS, /ONROW = function\(r\)\{ accomWatchRow_\(r, ctx\); \};/);
  assert.match(ACCOMJS, /function accomWatchRow_\(r, w\)\{[\s\S]{0,400}?accomCardBody_\(\{/, 'the drawer is drawn by the builder of the leader\'s own tab');
  assert.equal(ACCOMJS.split('function accomCardBody_(').length, 2, 'ONE builder of the card');

  // OTHER WEEKS, PAYING AND THE BENCHMARKS ARE ON THE REPORT: the page's own button says so and leads there; nothing is paid from the supervising view
  // (since handbook Part 340 the page writes one language at a time: the English is asked of t() and its Swahili stands in the file's table)
  assert.ok(ACCOMJS.includes("+ esc(t('Accommodation report: other weeks, paying and the benchmarks')) + '</button></div>'"), 'the button\'s words');
  assert.ok(ACCOMJS.includes("'Accommodation report: other weeks, paying and the benchmarks': 'Ripoti ya malazi: wiki nyingine, kulipa na viwango'"), 'and their Swahili');
  assert.ok(ACCOMJS.includes("function accomWatchReport_(){ go('accomrep'); return false; }"), 'the button leads to the report');
  const watch = ACCOMJS.slice(ACCOMJS.indexOf('function accomWatchDraw_('), ACCOMJS.indexOf("/* FINANCE'S AUTOMATED WEEKLY LIST"));
  assert.ok(watch.length > 2000 && !/accommodationMarkPaid|accomMarkPaid_|accommodationBenchSave|accommodationBenchClear/.test(watch), 'the supervising view writes nothing');
  assert.match(sup.text, /Other weeks, paying and the benchmarks are on the Accommodation report\./);
  assert.match(rSup.en.a, /Other weeks, paying and setting the benchmarks are on the Accommodation report\./);
  assert.match(rSup.sw.a, /Wiki nyingine, kulipa na kuweka viwango ni kwenye Ripoti ya malazi\./);

  // ANYONE ELSE NOT ENROLLED READS ONE LINE: the line the tab always had
  assert.match(ACCOMJS, /if \(!allowed\('accomrep'\)\) \{[^\n]*\n\s*accomNoList_\(\);\s*\n[^\n]*\n\s*\+ '<div style="padding:12px 14px">' \+ accomOwnNote_\(d\) \+ '<\/div><\/div>';\s*\n\s*return;/);
  assert.ok(ACCOMJS.includes(": t('Your role does not take part in weekly accommodation.');") && ACCOMJS.includes("'Your role does not take part in weekly accommodation.': 'Wadhifa wako hauingii kwenye malazi ya kila wiki.'"), 'the line itself, in each language');
  assert.match(sup.text, /Anyone else not enrolled reads one line\.$/);

  // THE WITHHELD WEEK. The grace is the owner's "2-Monday grace": the second Monday after the day a new leader began; before it nobody is withheld; on it, with the letter
  // and the confirmation not BOTH in, the week is withheld; a leader from before the rule began is never asked
  assert.equal(ONB_STARTS, '2026-12-14');
  assert.equal(onbDeadline('2026-12-15'), '2026-12-28'); assert.equal(onbDeadline('2026-12-14'), '2026-12-28'); assert.equal(onbDeadline('2026-12-20'), '2026-12-28'); assert.equal(onbDeadline('2026-12-21'), '2027-01-04');
  assert.equal(onbState('2026-12-15', false, '2026-12-27').state, 'grace'); assert.equal(onbState('2026-12-15', false, '2026-12-28').state, 'blocked');
  assert.equal(onbState('2026-12-15', true, '2027-02-01').state, 'complete'); assert.equal(onbState('2026-12-01', false, '2027-02-01').state, 'exempt');
  // ... the server reads such a week Not met whatever the figures say, on the leader's own tab and on Finance's list alike
  assert.match(PORTAL, /const blocked = onboarding\.state === 'blocked';\s*\n[^\n]*\n\s*met: blocked \? false : judged\.met, per: judged\.per,/, 'the leader\'s own tab');
  assert.match(PORTAL, /amount: e\.bench\.amount, met: onboarding\.state === 'blocked' \? false : judged\.met, metByFigures: judged\.met, per: judged\.per, onboarding \};/, 'Finance\'s list');
  // ... and the page SAYS so in the three places the card names: the one card builder (the leader's own tab and the supervising drawer) and Finance's drawer
  assert.ok(ACCOMJS.includes("esc(locked ? t('Accommodation is withheld: the appointment letter and the training confirmation were not both in when this week was locked.')"), 'a locked week says it was so when it was locked');
  assert.ok(ACCOMJS.includes(": o.deadline ? bonusT_('Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin (the grace ended {d}). Once both are in, the week is judged on its figures.', { d: o.deadline })"),
    'the page\'s words: the day the grace ended is printed, and what ends it');
  assert.ok(ACCOMJS.includes(": t('Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin. Once both are in, the week is judged on its figures.')) + '</div>';"), 'and with no day known, none is made up');
  assert.ok(ACCOMJS.includes("'Malazi hayatolewi: hati ya uteuzi na uthibitisho wa mafunzo havijakamilika kwenye Hope Admin (neema iliisha {d}). Vikikamilika, wiki huhukumiwa kwa takwimu zake.'"), 'the same sentence in Swahili');
  assert.match(ACCOMJS, /function accomBlockedNote_\(o, locked\)\{\s*\n\s*if \(!o \|\| o\.state !== 'blocked'\) return '';/, 'only a withheld week says it');
  assert.match(ACCOMJS, /function accomCardBody_\(d\)\{[\s\S]{0,1200}?\+ accomBlockedNote_\(d\.onboarding, d\.locked\)/, 'on the card (the leader\'s own tab and the supervising drawer)');
  assert.match(ACCOMJS, /function accomRepRow_\(r\)\{[\s\S]{0,1600}?\+ accomBlockedNote_\(r\.onboarding, /, 'in Finance\'s drawer');
  assert.match(held.text, /^Accommodation withheld: once the two-Monday grace ends, a new leader's appointment letter and training confirmation must both be in on Hope Admin, or the week reads Not met even if the figures pass\./);
  assert.match(held.text, /The leader's own card, the supervising view and Finance's list say so\./);
  assert.match(rHeld.en.a, /the appointment letter and the training confirmation are not both in on Hope Admin, and the two-Monday grace has ended\. The week reads Not met even if sales, collection and recovery pass\./);
  assert.match(rHeld.sw.a, /hati ya uteuzi na uthibitisho wa mafunzo havijakamilika vyote kwenye Hope Admin, na neema ya Jumatatu mbili imeisha\. Wiki husomeka Haijafikiwa hata mauzo, makusanyo na marejesho yakifikia\./);
  // ... the words of the verdict are the page's own
  assert.ok(ACCOMJS.includes("v === false ? t('Not met')") && ACCOMJS.includes("'Not met': 'Haijafikiwa'"), 'Not met / Haijafikiwa is the page\'s word, one language at a time');
  // ONLY THE ADMIN FILES THEM: both writes ask for the admin first
  assert.match(PORTAL, /async function hopeAdminUploadLetter\(db, user, p\) \{\s*\n\s*requireAdmin\(user\);/); assert.match(PORTAL, /async function hopeAdminConfirmTraining\(db, user, p\) \{\s*\n\s*requireAdmin\(user\);/);
  assert.match(held.text, /Only the Admin files them; then the week is judged on its figures \(a locked week: after Lock again\)\.$/);
  assert.match(rHeld.en.a, /Only the Admin files them, so ask the Admin\. Once both are in, the week is judged on its figures \(a locked week: after Lock again\)\.$/);
  assert.match(rHeld.sw.a, /Admin pekee ndiye huviweka, kwa hiyo mwombe Admin\. Vikikamilika vyote viwili, wiki huhukumiwa kwa takwimu zake \(wiki iliyofungwa: baada ya Funga upya\)\.$/);

  // WHO IS SENT WHAT. The supervising card and answer: the holders of either report and the admin, never a leader who holds only their own tab, never a phone.
  // The withheld card and answer: a leader too (their own card now says it), never a person with no accommodation screen, never a phone.
  const plain = { source: 'portal', allTabs: false, tabs: ['dashboard', 'calls'], leader: false }, leader = { source: 'portal', allTabs: false, tabs: ['accom', 'dashboard'], leader: false };
  const fin = { source: 'portal', allTabs: false, tabs: ['accom', 'accomrep'], leader: false }, pts = { source: 'portal', allTabs: false, tabs: ['pointsrep'], leader: false };
  const admin = { source: 'portal', allTabs: true, tabs: [], leader: false }, phoneLeader = { source: 'call', allTabs: false, tabs: [], leader: true };
  assert.deepEqual(held.tabs, ['accom', 'accomrep', 'pointsrep']); assert.deepEqual(rHeld.tabs, held.tabs); assert.equal(sup.where, 'web'); assert.equal(held.where, 'web');
  for (const e of [rSup, rHeld]) assert.ok(!e.any && !e.portal && !e.call, e.id + ' says who it is for once');
  for (const [who, name, wantSup, wantHeld] of [[plain, 'no accommodation screen', false, false], [leader, 'a leader', false, true], [fin, 'the Accommodation report', true, true], [pts, 'the Points report', true, true], [admin, 'the admin', true, true], [phoneLeader, 'a phone', false, false]]) {
    assert.equal(K.cardAllowed(sup, who), wantSup, 'the supervising card, ' + name); assert.equal(K.cardAllowed(held, who), wantHeld, 'the withheld card, ' + name);
    assert.equal(faqAllowed(rSup, who), wantSup, 'the supervising answer, ' + name); assert.equal(faqAllowed(rHeld, who), wantHeld, 'the withheld answer, ' + name);
  }
  // THE OWNER'S OWN WORDS FIND THE CARD, and so do the words a holder would type; a leader and a phone get nothing of the supervising view from the same words
  const owners = 'am the admin and i cant supervise / crosscheck (Malazi / Accommodation Wadhifa wako hauingii kwenye malazi ya kila wiki. / Your role does not take part in weekly accommodation.)';
  for (const q of [owners, 'how do I supervise accommodation', 'nataka kusimamia malazi ya viongozi', 'can I cross check a leader\'s card on Accommodation', 'orodha ya usimamizi wa malazi inaonyesha nini']) {
    for (const who of [admin, fin, pts]) assert.ok(K.pickCards(who, q).some(c => c.id === sup.id), q.slice(0, 50) + ': ' + K.pickCards(who, q).map(c => c.id).join(', '));
    for (const who of [leader, plain, phoneLeader]) assert.ok(!K.pickCards(who, q).some(c => c.id === sup.id), 'not for a person without the report: ' + q.slice(0, 50));
  }
  for (const q of ['kwa nini malazi yangu hayatolewi', 'why is my accommodation withheld', 'my figures pass but the card reads Not met', 'kadi inasema neema iliisha']) {
    for (const who of [leader, fin, admin]) assert.ok(K.pickCards(who, q).some(c => c.id === held.id), q + ': ' + K.pickCards(who, q).map(c => c.id).join(', '));
    for (const who of [plain, phoneLeader]) assert.ok(!K.pickCards(who, q).some(c => c.id === held.id), 'not for a person with no accommodation screen: ' + q);
  }
  // WITH THE AI OFF: each ready answer answers its own two questions for the people it is for, and a person it is not for is neither answered from it nor offered it
  for (const l of ['sw', 'en']) {
    for (const who of [fin, pts, admin]) { const m = faqMatchSorter(who, rSup[l].q); assert.equal(m && m.best && m.best.id, 'accom-supervise', l + ': ' + JSON.stringify(m && { best: m.best && m.best.id, near: (m.near || []).map(x => x.id) })); }
    for (const who of [leader, fin, admin]) { const m = faqMatchSorter(who, rHeld[l].q); assert.equal(m && m.best && m.best.id, 'accom-withheld', l + ': ' + JSON.stringify(m && { best: m.best && m.best.id, near: (m.near || []).map(x => x.id) })); }
    for (const who of [leader, plain, phoneLeader]) { const no = faqMatchSorter(who, rSup[l].q); assert.ok(!(no.best && no.best.id === 'accom-supervise') && !(no.near || []).some(x => x.id === 'accom-supervise'), 'the supervising answer is not for them: ' + l); }
    for (const who of [plain, phoneLeader]) { const no = faqMatchSorter(who, rHeld[l].q); assert.ok(!(no.best && no.best.id === 'accom-withheld') && !(no.near || []).some(x => x.id === 'accom-withheld'), 'the withheld answer is not for them: ' + l); }
    // the older answers about the same screens still answer their own questions
    for (const id of ['weekly-bonus']) { const old = READY.find(x => x.id === id), mo = faqMatchSorter(fin, old[l].q); assert.equal(mo && mo.best && mo.best.id, id, 'the older answer still answers its own question: ' + id + ' ' + l); }
  }
  // the screen note says both halves of the tab
  assert.match(TAB_NOTES.accom[1], /A leader's own weekly accommodation card: /); assert.match(TAB_NOTES.accom[1], /Not enrolled but holding the Accommodation or Points report \(admin always\): every enrolled leader's card\.$/);
  // no figure of a person, no name, and not a word of the write-off. The list is the write-off's own words (STAFF_WORDS), not the longer one kept for the Extra followup
  // checklist: that one also bars "confirmation" and "uthibitisho", which here are the leadership TRAINING confirmation's own name on Hope Admin (handbook Part 219)
  for (const text of [sup.text, held.text, rSup.sw.q, rSup.sw.a, rSup.en.q, rSup.en.a, rHeld.sw.q, rHeld.sw.a, rHeld.en.q, rHeld.en.a, TAB_NOTES.accom[1]]) {
    assert.deepEqual(findWords(text, WRITEOFF_WORDS), [], 'a word of the write-off in the accommodation teaching: ' + text.slice(0, 60));
    assert.ok(!/TZS|\d{3,}/.test(text), 'a figure in the accommodation teaching: ' + text.slice(0, 60));
  }
});
