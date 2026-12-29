/* ONE LANGUAGE AT A TIME, ON EVERY SCREEN OF THE PORTAL (handbook Part 343). The owner, 28 Dec 2026: "i think as per agreement i
   shouldnt see mixed language nomore" ... "THE whole system : and multi language switch on top is one that works".

   The standard (test/language-standard.test.mjs) is how a screen is WRITTEN from now on: English where it is used, its Swahili in a
   table. Most screens were written before it and still say "Swahili / English" in one text; bringing them over a few at a time is
   the pace the owner objected to. So one file, public/mod/lang.js, cuts every such text to the language of the top switch before a
   person sees it, on every screen at once, the server's messages included. It works from a TABLE made from the sources by
   tools/language-cut/build.mjs, plus the texts a person judged in tools/language-cut/data/by-hand.json.

   HOPE Calls (handbook Part 345) carries the same cutter, comments taken out, with a table of its own, written into public/call.html
   between LX-CALLS-BEGIN and LX-CALLS-END by the same builder.

   What is held here (the page side, an observer on the document, needs a browser: tools/browser-checks/portal-one-language.mjs and
   call-one-language.mjs):

     1. the table in the file is the one the sources give, and the builder has nothing open: no text with a slash it cannot read,
        nothing judged by hand that no screen writes any more, no text it would read another way than meant;
     2. on EVERY text of the sources: reading twice changes nothing, the Swahili shown is the screen's own words in the screen's own
        order (nobody's new Swahili), and the owner's loan words and the terms of the work come through as they were;
     3. the rules of the cutter, each on a small table of its own: a pair, its edges, a pair with a value, the pieces of a line, a
        text written out in full, the kinds of value, and what somebody TYPED is never taken for a text of the system;
     4. the builder refuses a mistake: each of its checks is run once against a by-hand file that makes that mistake;
     5. the portal loads the file once, by BUILD, before it draws, and HOPE Calls carries its own cut of it; the Upload page and the
        two functions that never slow down know nothing of it; what the page reads back from its own chips is not a word of a
        language. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as acorn from 'acorn';
import { build, buildAll, callsBlock, blockIn, loadCutter, tableIn, dataText, readByHand, saysPart, BY_HAND, TARGET, CALLS_TARGET, ROOT } from '../tools/language-cut/build.mjs';
import { INLINE } from '../tools/language-audit/html.mjs';

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SRC = fs.readFileSync(TARGET, 'utf8');
const LX = loadCutter(SRC);
const ALL = buildAll(ROOT), B = ALL.portal, C = ALL.calls;
const PAGE = fs.readFileSync(CALLS_TARGET, 'utf8');
/* HOPE Calls' cutter, as its page carries it */
const CX = (() => { const m = { exports: {} }; new Function('module', 'exports', blockIn(PAGE))(m, m.exports); return m.exports; })();
const HAND = JSON.parse(fs.readFileSync(BY_HAND, 'utf8'));
const en = (t) => LX.cut(t, 'en'), sw = (t) => LX.cut(t, 'sw');
const cen = (t) => CX.cut(t, 'en'), csw = (t) => CX.cut(t, 'sw');

/* A by-hand file with one thing changed, for the builder to refuse. */
function withHand(change) {
  const h = JSON.parse(fs.readFileSync(BY_HAND, 'utf8'));
  change(h);
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hope-lang-cut-')), 'by-hand.json');
  fs.writeFileSync(f, JSON.stringify(h));
  return f;
}

/* ------------------------------------------------------------------ 1. the table ------------------------------------------------------------------ */

test('THE TABLE IN THE FILE IS THE ONE THE SOURCES GIVE: a screen that gains, loses or rewords a two-language text fails here until the builder is run again', () => {
  assert.equal(tableIn(SRC) === dataText(B.data), true, 'public/mod/lang.js: the table is not the one the sources give. Run: node tools/language-cut/build.mjs');
  const c = B.report.counts;
  assert.ok(c.withSlash > 4000 && c.static > 3000 && c.dynamic > 300 && c.said > 300, 'the builder is reading the screens it is meant to: ' + JSON.stringify(c));
  assert.equal(blockIn(PAGE) === callsBlock(SRC, C.data), true, 'public/call.html: the cutter\'s block is not the one the sources give. Run: node tools/language-cut/build.mjs');
  const k = C.report.counts;
  assert.ok(k.withSlash > 400 && k.static > 300 && k.dynamic > 40 && k.said > 80, 'and the phone\'s: ' + JSON.stringify(k));
});

test('THE BUILDER HAS NOTHING OPEN: every text with a slash is read or judged, nothing judged by hand is stale, and no text would be read another way than meant', () => {
  const show = (list) => JSON.stringify(list.slice(0, 3)).slice(0, 600);
  // a judgement is stale only where NEITHER the portal nor HOPE Calls writes its text any more
  assert.equal(ALL.stale.length, 0, 'judged by hand, but no screen writes it any more (take it out of by-hand.json): ' + show(ALL.stale));
  for (const [name, r] of [['the portal', B.report], ['HOPE Calls', C.report]]) {
    assert.equal(r.left.length + r.lost.length + r.irregular.length, 0, name + ': a text with a slash that no rule can read; judge it in tools/language-cut/data/by-hand.json (cut, say or leave): ' + show([...r.left, ...r.lost, ...r.irregular]));
    assert.equal(r.unjudged.length, 0, name + ': a text holds two languages with no slash between them and nobody has judged it: ' + show(r.unjudged));
    assert.equal(r.conflicts.length, 0, name + ': the cutter would read a text another way than meant: ' + show(r.conflicts));
    assert.equal(r.extra.filter((x) => !x.oneLang).length, 0, name + ': the cutter would cut a text although nothing says it holds a pair: ' + show(r.extra.filter((x) => !x.oneLang)));
  }
});

/* ------------------------------------------------------------- 2. every text of the sources ------------------------------------------------------------- */

const words = (t) => t.match(/\{\d+\}|[A-Za-z0-9\u00C0-\u024F]+/g) || [];
/* Are the words of `part` the words of `whole`, in the same order, with nothing added? */
function within(part, whole) {
  const a = words(part), b = words(whole);
  let j = 0;
  for (const w of a) { while (j < b.length && b[j] !== w) j++; if (j === b.length) return false; j++; }
  return true;
}

test('ON EVERY TEXT OF THE SOURCES: reading it twice changes nothing, and the Swahili shown is the screen\'s own words in the screen\'s own order', () => {
  for (const [name, built, E, S, floor] of [['the portal', B, en, sw, [9000, 3000, 3000]], ['HOPE Calls', C, cen, csw, [1200, 300, 300]]]) {
    let n = 0, cutEn = 0, cutSw = 0;
    for (const t of built.texts.keys()) {
      if (/\{\d+\}/.test(t)) continue;                    // a text with a value is held, value filled in, by the builder's own replay
      n++;
      const e = E(t), s = S(t);
      if (e !== t) cutEn++;
      if (s !== t) cutSw++;
      assert.equal(E(e), e, name + ': read twice in English, it changes again: ' + JSON.stringify(t));
      assert.equal(S(s), s, name + ': read twice in Swahili, it changes again: ' + JSON.stringify(t));
      assert.equal(within(s, t), true, name + ': the Swahili shown holds a word the screen does not: ' + JSON.stringify(t) + ' -> ' + JSON.stringify(s));
    }
    assert.ok(n > floor[0] && cutEn > floor[1] && cutSw > floor[2], name + ': the texts were read: ' + n + ', ' + cutEn + ' cut in English, ' + cutSw + ' in Swahili');
  }
});

test('NOBODY\'S NEW SWAHILI: of a text written out by hand, the Swahili side is the text itself or its own words with the English taken out', () => {
  let n = 0;
  for (const group of ['say', 'drawn', 'drawnCalls']) {
    for (const [t, v] of Object.entries(HAND[group])) {
      n++;
      // both sides alike = the Swahili said only part of it, so both read the English (no word of Swahili is made)
      if (v[0] !== null && v[0] !== v[1]) assert.equal(within(v[0], t), true, group + ': the Swahili side holds a word the text does not: ' + JSON.stringify(t));
    }
  }
  // a text that was Swahili only is given its English and nothing else: its Swahili is the text
  for (const [t, v] of Object.entries(HAND.english)) { n++; assert.equal(typeof v, 'string', 'english: ' + t); }
  assert.ok(n > 300, 'the by-hand file was read: ' + n);
  // and every value of a text is on both sides: a figure, a name or a date is never lost to a language
  const holes = (x) => [...new Set(x.match(/\{\d+\}/g) || [])].sort().join('');
  for (const [t, v] of Object.entries(HAND.english)) assert.equal(holes(v), holes(t), 'english: a value is lost or made up: ' + JSON.stringify(t));
});

test('THE OWNER\'S LOAN WORDS AND THE TERMS OF THE WORK COME THROUGH AS THEY WERE, in both languages', () => {
  const loan = JSON.parse(read('tools/language-audit/data/loan-words.json'));
  const list = Array.isArray(loan) ? loan : (loan.words || Object.keys(loan));
  for (const w of ['Sales', 'Collection', 'Recovery']) {
    assert.ok(JSON.stringify(list).includes(w), 'the loan-words file names ' + w);
    for (const t of [w, w + ' %', w.toUpperCase(), 'PMO ' + w, 'Early ' + w]) { assert.equal(en(t), t, t); assert.equal(sw(t), t, t); assert.equal(cen(t), t, t); assert.equal(csw(t), t, t); }
  }
  assert.ok(HAND.terms.length >= 25, 'the terms kept in one form are listed: ' + HAND.terms.length);
  for (const t of HAND.terms) { assert.equal(en(t), t, 'a term changed in English: ' + t); assert.equal(sw(t), t, 'a term changed in Swahili: ' + t);
    assert.equal(cen(t), t, 'a term changed in English on the phone: ' + t); assert.equal(csw(t), t, 'a term changed in Swahili on the phone: ' + t); }
  // a term stays inside a longer text too: the status a person picks is the word they know
  assert.equal(en('Hali / Status: AMETOA AHADI'), 'Status: AMETOA AHADI');
  assert.equal(sw('Hali / Status: AMETOA AHADI'), 'Hali: AMETOA AHADI');
});

test('THE BY-HAND FILE IS PLAIN DATA AND HOLDS NOBODY: no number long enough to be a phone, an account or an identity number', () => {
  assert.deepEqual(Object.keys(HAND).sort(), ['_about', 'cut', 'drawn', 'drawnCalls', 'edges', 'english', 'free', 'kinds', 'leave', 'loose', 'open', 'pairs', 'partial', 'reads', 'same', 'say', 'terms', 'terse']);
  assert.equal(/\d{9,}/.test(JSON.stringify(HAND)), false, 'a long number in by-hand.json: a text that carries one is written with a place for it ({1})');
  const h = readByHand();
  assert.ok(h.say.size > 150 && h.kinds.size > 100, 'the builder reads it: ' + h.say.size + ' written out, ' + h.kinds.size + ' with places');
});

test('NOTHING IS LOST BY THE SWITCH: where the Swahili said only part of a message, both languages read the English, whole', () => {
  // the rule of the builder itself: fewer sentences and under two thirds of the length
  assert.equal(saysPart('Akaunti yako imezimwa.', 'Your account has been switched off. Ask your PMO officer.'), true);
  assert.equal(saysPart('Simu iliyofungwa haiwezi kufutwa: ifungue kwanza.', 'A LOCKED phone cannot be deleted. Unlock it first.'), false, 'the same said in fewer words is not a part');
  for (const t of [
    'Akaunti yako imezimwa. / Your account has been switched off. Ask your PMO officer.',
    'Hakuna mdaiwa anayelingana. / No defaulter matches that \u2014 check the spelling, or whether their deck has been uploaded.',
  ]) assert.equal(sw(t), en(t), t);
  // and a short Swahili line judged to say it all stays Swahili
  assert.equal(sw('Deki halikuhakikiwa safari hii. / The deck could not be checked this time \u2014 the customer flags below are unverified.'), 'Deki halikuhakikiwa safari hii.');
  assert.ok(HAND.partial.length >= 5 && HAND.terse.length >= 10, 'the judgements are kept: ' + HAND.partial.length + ' partial, ' + HAND.terse.length + ' terse');
});

/* ------------------------------------------------------------- 3. the rules of the cutter ------------------------------------------------------------- */

/* A small table of its own. pairs: [first, second, flags]; with a {n} in it a pair is a pattern. said: { text: [sw, en] or [sw, en, kinds] }. */
function table({ pairs = [], said = {} }) {
  const data = { v: 3, reach: 300, P: '', D: [], W: [], G: [], X: [], Y: [] };
  for (const [a, b, f = 0] of pairs) { if (/\{\d+\}/.test(a + b)) data.D.push([a, b, f]); else data.P += LX.encPair(a, b, f); }
  for (const [t, v] of Object.entries(said)) {
    const s = v[0] === null ? 0 : v[0], e = v[1] === null ? 0 : v[1];
    if (/\{\d+\}/.test(t)) data.Y.push(v[2] ? [t, s, e, v[2]] : [t, s, e]); else data.X.push([LX.wholeKey(LX.hashOf(t)), t.length, s, e]);
  }
  return LX.make(data);
}

test('A PAIR: each half as the screen wrote it; a text the table does not know is left exactly as it is, mixed and never garbled', () => {
  const c = table({ pairs: [['Jina', 'Name'], ['Timu', 'Team'], ['Hifadhi', 'Save']] });
  assert.equal(c.cut('Jina / Name', 'en'), 'Name');
  assert.equal(c.cut('Jina / Name', 'sw'), 'Jina');
  assert.equal(c.cut('Jina / Name · Timu / Team', 'en'), 'Name · Team');
  assert.equal(c.cut('Jina / Name · Timu / Team', 'sw'), 'Jina · Timu');
  assert.equal(c.cut('"Hifadhi / Save"', 'en'), '"Save"', 'a pair inside quotes, brackets or a longer line is still the pair');
  assert.equal(c.cut('Sijui / Unknown', 'en'), 'Sijui / Unknown', 'not in the table: as written');
  assert.equal(c.cut('12 / 146', 'en'), '12 / 146');
  assert.equal(c.cut('PAID / OVERPAID', 'sw'), 'PAID / OVERPAID');
  assert.equal(c.cut('Jina  /\n Name', 'en'), 'Name', 'blanks and line ends are read as a browser draws them, as one blank');
  assert.equal(c.cut(' Jina / Name ', 'sw'), ' Jina ', 'and the blanks round a text stay where they were');
  assert.equal(c.cut('Jina/Name', 'en'), 'Jina/Name', 'a slash with no blank beside it is not how the screens write a pair: left as written');
  assert.equal(c.cut('JINA / NAME', 'en'), 'JINA / NAME', 'another spelling is another text');
  assert.equal(c.cut('', 'en'), '');
});

test('THE EDGES OF A PAIR: it is not taken out of the middle of a sentence unless the table says a word may stand there', () => {
  const strict = table({ pairs: [['Jina', 'Name']] });
  assert.equal(strict.cut('weka Jina / Name hapa', 'en'), 'weka Jina / Name hapa', 'a word right before and right after: a longer text this table does not know');
  assert.equal(strict.cut('Jina / Name ya mteja', 'en'), 'Jina / Name ya mteja', 'a word after the second half');
  assert.equal(strict.cut('Andika Jina / Name', 'sw'), 'Andika Jina / Name', 'a word before the first half');
  assert.equal(strict.cut('Timu, Jina / Name', 'en'), 'Timu, Jina / Name', 'a comma before it: the first half may be longer than this table knows');
  assert.equal(strict.cut('Jina / Name: THE GMO', 'en'), 'Name: THE GMO', 'a label and what it names: a mark after the pair is not a word');
  assert.equal(strict.cut('Jina / Name: THE GMO', 'sw'), 'Jina: THE GMO');
  assert.equal(strict.cut('(Jina / Name)', 'en'), '(Name)');
  assert.equal(strict.cut('1. Jina / Name', 'en'), '1. Name');
  const loose = table({ pairs: [['Imefunguliwa na', 'Opened by', LX.F_LOOSE_R], ['mteja', 'customer', LX.F_LOOSE_L | LX.F_LOOSE_R]] });
  assert.equal(loose.cut('Imefunguliwa na / Opened by THE GMO', 'en'), 'Opened by THE GMO');
  assert.equal(loose.cut('Imefunguliwa na / Opened by THE GMO', 'sw'), 'Imefunguliwa na THE GMO');
  assert.equal(loose.cut('kwa mteja / customer wa leo', 'sw'), 'kwa mteja wa leo');
  const enFirst = table({ pairs: [['Team', 'Timu', LX.F_EN_FIRST]] });
  assert.equal(enFirst.cut('Team / Timu', 'en'), 'Team', 'a pair the screen wrote English first');
  assert.equal(enFirst.cut('Team / Timu', 'sw'), 'Timu');
});

test('A PAIR WITH A VALUE: the value is on both sides and comes through; the longest known pair around a slash wins', () => {
  const c = table({ pairs: [['Imetumwa kwa {1}', 'Sent to {1}'], ['Wateja {1} wa {2}', '{1} customers of {2}'], ['Timu', 'Team'], ['Timu zote', 'All teams']] });
  assert.equal(c.cut('Imetumwa kwa THE GMO / Sent to THE GMO', 'en'), 'Sent to THE GMO');
  assert.equal(c.cut('Imetumwa kwa THE GMO / Sent to THE GMO', 'sw'), 'Imetumwa kwa THE GMO');
  assert.equal(c.cut('Imetumwa kwa THE GMO / Sent to THE OPM', 'en'), 'Imetumwa kwa THE GMO / Sent to THE OPM', 'two different values: not this pair');
  assert.equal(c.cut('Wateja 12 wa KONGOWE / 12 customers of KONGOWE', 'en'), '12 customers of KONGOWE');
  assert.equal(c.cut('Timu zote / All teams', 'en'), 'All teams');
  assert.equal(c.cut('Timu zote / All teams', 'sw'), 'Timu zote');
});

test('A TEXT WRITTEN OUT IN FULL, AND THE PIECES OF A LINE: a word the screens know in Swahili only has its English; a twin paragraph is shown in its own language only', () => {
  const c = table({ pairs: [['Jina', 'Name']], said: { 'leo': [null, 'today'], 'Wiki': [null, 'Week'], 'Hakuna data.': [null, ''], 'No data.': ['', null], 'Mwezi {1} / This month': ['Mwezi {1}', 'This month ({1})'] } });
  assert.equal(c.cut('leo', 'en'), 'today');
  assert.equal(c.cut('leo', 'sw'), 'leo');
  assert.equal(c.cut('Wiki · leo · Jina / Name', 'en'), 'Week · today · Name', 'the pieces of a line between " · " are read one by one');
  assert.equal(c.cut('Wiki · leo · Jina / Name', 'sw'), 'Wiki · leo · Jina');
  assert.equal(c.cut('leo atalipa', 'en'), 'leo atalipa', 'a whole text only: never a word inside a sentence');
  assert.equal(c.cut('Hakuna data.', 'en'), '', 'said in Swahili only: nothing in English (its twin says it)');
  assert.equal(c.cut('No data.', 'sw'), '');
  assert.equal(c.cut('No data.', 'en'), 'No data.');
  assert.equal(c.cut('Mwezi 2026-12 / This month', 'en'), 'This month (2026-12)', 'where the English half left the value out, the English written out keeps it');
  assert.equal(c.cut('Mwezi 2026-12 / This month', 'sw'), 'Mwezi 2026-12');
});

test('THE KINDS OF VALUE: a place takes a figure, a date or a name in capitals unless the table says otherwise, and never reaches over a slash or a middle dot', () => {
  const c = table({ pairs: [['Mteja', 'Customer'], ['bonasi imezimwa', 'the bonus is off']], said: {
    'Siku {1}': [null, 'Day {1}', 'c'], 'WIKI {1}': [null, 'WEEK {1}', 'n'], 'Imekubaliwa na {1}': [null, 'Approved by {1}', 'f'], 'bonasi: {1}': [null, 'bonus: {1}', 'o'], 'Mteja {1}': [null, 'Customer {1}', 'c'] } });
  assert.equal(c.cut('Siku 3', 'en'), 'Day 3');
  assert.equal(c.cut('Siku 2026-12-28', 'en'), 'Day 2026-12-28');
  assert.equal(c.cut('Siku ya kiongozi = kipande', 'en'), 'Siku ya kiongozi = kipande', 'c: the words of a sentence are not a value');
  assert.equal(c.cut('WIKI 3', 'en'), 'WEEK 3');
  assert.equal(c.cut('WIKI IJAYO ATALIPA', 'en'), 'WIKI IJAYO ATALIPA', 'n: figures only, so a comment typed in capitals is not taken');
  assert.equal(c.cut('Imekubaliwa na The Admin', 'en'), 'Approved by The Admin', 'f: any words');
  assert.equal(c.cut('Mteja / Customer', 'en'), 'Customer', 'a value is never a second language: the pair is the pair');
  assert.equal(c.cut('Mteja / Customer', 'sw'), 'Mteja');
  assert.equal(c.cut('Mteja 3 · Siku 4', 'en'), 'Customer 3 · Day 4', 'a value never reaches over " · ": each piece is its own');
  assert.equal(c.cut('bonasi: bonasi imezimwa / the bonus is off', 'en'), 'bonus: the bonus is off', 'o: the value may itself be a two-language label, read by itself');
  assert.equal(c.cut('bonasi: bonasi imezimwa / the bonus is off', 'sw'), 'bonasi: bonasi imezimwa');
  assert.equal(c.cut('bonasi: sijui / unknown', 'en'), 'bonasi: sijui / unknown', 'o: a slash the value does not lose by itself is not a value: left as written');
});

test('WHAT SOMEBODY TYPED IS SHOWN AS TYPED: with the real table, a comment that begins like a text of the system is not rewritten in either language', () => {
  for (const t of ['Mteja amesafiri', 'Mteja amesema atalipa kesho', 'leo atalipa', 'Siku ya jumatatu', 'Malipo ya wiki', 'Mdhamini amekubali kulipa', 'Ombi la mkopo mpya', 'siku hii',
    'WIKI IJAYO ATALIPA', 'Sasa ni dereva wa timu nyingine', '3 wiki zilizopita', 'Amesema atalipa / will pay tomorrow', 'Hapatikani / not reachable since Monday']) {
    assert.equal(en(t), t, 'English: ' + t);
    assert.equal(sw(t), t, 'Swahili: ' + t);
  }
});

test('THE REAL SCREENS, A SAMPLE OF WHAT A PERSON READS: labels, joined messages, the server\'s notes, in both languages', () => {
  const cases = [
    ['Mteja / Customer', 'Customer', 'Mteja'],
    ['Timu — mita ya kila siku / Team daily meter', 'Team daily meter', 'Timu — mita ya kila siku'],
    ['Imefutwa. / Deleted.', 'Deleted.', 'Imefutwa.'],
    ['WIKI 3 · 12/15–12/21 · SASA', 'WEEK 3 · 12/15–12/21 · NOW', 'WIKI 3 · 12/15–12/21 · SASA'],
    ['Siku 3', 'Day 3', 'Siku 3'],
    ['JUMLA — THE GMO', 'TOTAL — THE GMO', 'JUMLA — THE GMO'],
    ['Nyingine 1 / Other 1 (iliombwa 5,000)', 'Other 1 (requested 5,000)', 'Nyingine 1 (iliombwa 5,000)'],
    ['Recovery — tarehe / dates 2026-12-01 → 2026-12-15', 'Recovery — dates 2026-12-01 → 2026-12-15', 'Recovery — tarehe 2026-12-01 → 2026-12-15'],
    ['● Skrini nyeusi', '● Blank the screen', '● Skrini nyeusi'],
    ['bonasi: kiongozi hajapita asilimia yake ya wiki iliyopita / the leader has not beaten their own previous week', 'bonus: the leader has not beaten their own previous week', 'bonasi: kiongozi hajapita asilimia yake ya wiki iliyopita'],
    ['Legal / Demand Notices', 'Legal / Demand Notices', 'Legal / Demand Notices'],
    ['PAR (arrears / balance)', 'PAR (arrears / balance)', 'PAR (arrears / balance)'],
    ['2 / 2', '2 / 2', '2 / 2'],
  ];
  for (const [t, e, s] of cases) { assert.equal(en(t), e, 'English of ' + JSON.stringify(t)); assert.equal(sw(t), s, 'Swahili of ' + JSON.stringify(t)); }
});

/* ------------------------------------------------------------- 4. the builder refuses a mistake ------------------------------------------------------------- */

test('THE BUILDER REFUSES A MISTAKE, each of its checks run once against a by-hand file that makes it', () => {
  // (a) a text judged by hand that no screen writes
  const stale = build(ROOT, { byHand: withHand((h) => { h.english['Neno ambalo hakuna skrini inaliandika'] = 'A word no screen writes'; }) }).report;
  assert.ok(stale.stale.some((x) => x.includes('Neno ambalo hakuna skrini inaliandika')), 'a stale by-hand text is named');
  // (b) a short text given a place that takes any words reads sentences that are not its own ("Siku {1}" would take "Siku ya kiongozi = ...")
  assert.equal(HAND.drawn['Siku {1}'] !== undefined && !HAND.free.includes('Siku {1}'), true, 'the text this mistake is made on is still there, and still tight');
  const loose = build(ROOT, { byHand: withHand((h) => { h.free.push('Siku {1}'); }) }).report;
  assert.ok(loose.conflicts.some((x) => x.by === 'Siku {1}' && /not its own/.test(x.why)), 'a text that reads a text that is not its own is refused: ' + JSON.stringify(loose.conflicts.slice(0, 2)).slice(0, 300));
  // (c) a text written out in a way the cutter would not say it (a value the text does not hold)
  const made = build(ROOT, { byHand: withHand((h) => { h.english['Siku {1}{2}'] = 'Day {1}{2} of {9}'; }) }).report;
  assert.ok(made.conflicts.some((x) => /a value the text does not hold/.test(x.why)), 'a made-up value is refused');
  // (d) the kinds are one letter for each place, of the four there are
  assert.throws(() => build(ROOT, { byHand: withHand((h) => { h.kinds['Futa {1} ya {2}?'] = 'x'; }) }), /kinds of .* must be one letter/);
  assert.throws(() => build(ROOT, { byHand: withHand((h) => { h.kinds['Futa {1} ya {2}?'] = 'c'; }) }), /kinds of .* must be one letter/);
  // (e) a text is judged once: not both cut and written out, and a term left as it is has no English
  const unmarked = HAND.cut[0].replace(/\[\[<?|\]\]/g, '');
  assert.throws(() => build(ROOT, { byHand: withHand((h) => { h.say[unmarked] = [null, 'x']; }) }), /both cut and written out in full/);
  assert.throws(() => build(ROOT, { byHand: withHand((h) => { h.english[h.terms[0]] = 'x'; }) }), /a term left as it is, and also written out/);
  // (f) what a written-out text is ALLOWED to read beside its own is checked too: an allowance nothing uses is stale
  const allowed = Object.keys(HAND.reads)[0];
  const idle = build(ROOT, { byHand: withHand((h) => { h.reads[allowed].push('Maandishi ambayo hakuna skrini inayaandika {1}'); }) }).report;
  assert.ok(idle.stale.some((x) => /^reads: /.test(x) && x.includes('Maandishi ambayo hakuna skrini inayaandika')), 'an allowance nothing uses is named');
  // (g) a half that would swallow its neighbour: a pair that runs across the edge of an element (a link beside a label) is judged
  // by a person, or the builder says so; and a text listed as looked at that has no such pair is stale
  const unlooked = buildAll(ROOT, { byHand: withHand((h) => { h.edges = []; }) });
  const uneven = [...unlooked.portal.report.conflicts, ...unlooked.calls.report.conflicts].filter((x) => /runs across the edge of an element/.test(x.why));
  assert.ok(uneven.length > 0, 'an uneven pair nobody looked at is refused');
  assert.equal(new Set(uneven.map((x) => x.t)).size, HAND.edges.length, 'the list holds exactly the pairs that need a look, on the portal and on the phone');
  const idleEdge = build(ROOT, { byHand: withHand((h) => { h.edges.push('Hifadhi / Save'); }) }).report;
  assert.ok(idleEdge.stale.some((x) => /no pair of this text has an uneven edge/.test(x) && x.includes('Hifadhi / Save')), 'a looked-at entry with nothing to look at is stale');
  // (h) two places a person has not said hold one value: refused, not guessed (a label in each language would be left uncut on the screen)
  const guessed = build(ROOT, { byHand: withHand((h) => { h.same = []; }) }).report;
  assert.ok(guessed.conflicts.some((x) => /taken for one value/.test(x.why)), 'a value assumed the same is refused until looked at');
  const idleSame = build(ROOT, { byHand: withHand((h) => { h.same.push('Hifadhi / Save'); }) }).report;
  assert.ok(idleSame.stale.some((x) => /^same: /.test(x) && x.includes('Hifadhi / Save')), 'and a "same" with nothing to take for one is stale');
});

test('A HALF DOES NOT TAKE ITS NEIGHBOUR: a link or a figure beside a label stays in both languages, and an English half keeps the numbers', () => {
  assert.equal(en('Hatua za malipo / Payment steps💬 SMS'), 'Payment steps💬 SMS');
  assert.equal(sw('Hatua za malipo / Payment steps💬 SMS'), 'Hatua za malipo💬 SMS');
  assert.equal(sw('Ukumbusho kwa mdhamini / Guarantor reminder💬 SMS'), 'Ukumbusho kwa mdhamini💬 SMS');
  assert.equal(sw('Jina lako / Your name✅ 3'), 'Jina lako✅ 3');
  assert.equal(en('Jina lako / Your name✅ 3'), 'Your name✅ 3');
  assert.equal(en('Msingi / baseline: Monday initial · mwisho wa wiki / week-end: 12 · lengo la kampuni / company target TZS 5 (7 teams).'), 'baseline: Monday initial · week-end: 12 · company target TZS 5 (7 teams).');
  assert.equal(sw('INA KESI TAYARI / ALREADY HOLDS A CASE · 4 viungo fungua kesi / open the case →'), 'INA KESI TAYARI · 4 viungo fungua kesi →');
  assert.equal(en('INA KESI TAYARI / ALREADY HOLDS A CASE · 4 viungo fungua kesi / open the case →'), 'ALREADY HOLDS A CASE · 4 links open the case →');
  // what the Swahili half said with a number or a name, the English says too
  assert.equal(en('Una imprest 2 iliyoidhinishwa bila retirement (A1, A2). Retire hiyo kwanza, kisha omba. / You have 2 approved imprests not yet retired. Retire the previous one first, then request.'),
    'You have 2 approved imprests not yet retired (A1, A2). Retire the previous one first, then request.');
  assert.equal(en('Ombi limetumwa · simu 3 imearifiwa / phone(s) buzzed'), 'Request sent · 3 phone(s) buzzed');
  assert.equal(sw('Ombi limetumwa · simu 3 imearifiwa / phone(s) buzzed'), 'Ombi limetumwa · simu 3 imearifiwa');
});

/* ------------------------------------------------------------- 5. the page ------------------------------------------------------------- */

test('THE PAGE LOADS THE FILE ONCE, BY BUILD, BEFORE IT DRAWS; a page that could not fetch it shows both languages as before', () => {
  const app = read('public/app.html');
  const build_ = /var BUILD = '([^']+)'/.exec(app)[1];
  const tags = [...app.matchAll(/<script src="\/mod\/lang\.js\?v=([^"]+)"><\/script>/g)];
  assert.equal(tags.length, 1, 'one script tag');
  assert.equal(tags[0][1], build_, 'the tag carries BUILD (' + build_ + '), so a new version is fetched once and an old one never outlives its page');
  assert.ok(tags[0].index < app.indexOf('<body'), 'in the head: a text is cut before it is first painted');
  assert.ok(tags[0].index < app.indexOf('<script>'), 'before the page\'s own script');
  // the file stands alone: it asks nothing of the page at load, and the page asks nothing of it that it cannot do without
  assert.match(SRC, /if \(!doc \|\| !w\.MutationObserver \|\| !doc\.createTreeWalker\) return;/);
  assert.match(SRC, /try \{ install\(root\); \} catch \(e\)/);
  for (const use of [...app.matchAll(/\bLX\.\w+/g)].map((m) => app.slice(Math.max(0, m.index - 20), m.index))) assert.match(use, /window\.LX\) $/, 'the page guards its calls into the file');
  assert.match(read('public/mod/present.js'), /if \(window\.LX\) LX\.now\(\);/, 'the Presentation measures a slide in the language it will be read in');
  const vercel = JSON.parse(read('vercel.json'));
  assert.ok(vercel.headers.some((h) => h.source === '/mod/(.*)' && h.headers.some((x) => x.key === 'Cache-Control' && /no-cache/.test(x.value))), 'served like the page: revalidated, never stale');
});

test('HOPE CALLS CARRIES ITS OWN CUT OF IT; EVERY OTHER PAGE HAS THE SAME SWITCH; THE TWO FUNCTIONS THAT NEVER SLOW DOWN KNOW NOTHING OF IT', () => {
  // the phone: written into the page itself (nothing more for a phone to fetch), in the head, before the page draws
  assert.equal(PAGE.split('/*LX-CALLS-BEGIN*/').length, 2, 'once');
  assert.ok(PAGE.indexOf('/*LX-CALLS-BEGIN*/') < PAGE.indexOf('<body'), 'in the head: a text is cut before it is first painted');
  assert.equal(/<script[^>]+src="[^"]*lang\.js/.test(PAGE), false, 'the phone does not fetch the portal\'s file');
  assert.equal(/\bfetch\(|XMLHttpRequest|sendBeacon|importScripts/.test(blockIn(PAGE)), false, 'and the block asks nothing of any server');
  // its switch: English first, the choice the portal keeps under the same name, on the sign-in card and beside the search box
  assert.ok(PAGE.includes("S.lang = localStorage.getItem('hopeLang2') === 'sw' ? 'sw' : 'en';"), 'anything but a remembered Swahili is English');
  assert.match(PAGE, /b\.onclick = function\(\)\{\s*S\.lang = S\.lang === 'sw' \? 'en' : 'sw';\s*try \{ localStorage\.setItem\('hopeLang2', S\.lang\); \}[^\n]*\n\s*langShow_\(\);\s*if \(window\.LX && LX\.flip\) LX\.flip\(\);/, 'one press is kept and the screen is read again');
  assert.equal((PAGE.match(/<button type="button" class="langBtn[^"]*" title="Lugha \/ Language">EN<\/button>/g) || []).length, 2, 'two buttons');
  for (const f of ['public/mkopo.html', 'public/dashboard.html']) assert.equal(/lang\.js|\bLX\./.test(read(f)), false, f + ' does not load the file');
  // the front page (29 Dec, Part 347) fetches it for its menu alone: the ordinary visit has gone on to HOPE Calls before anything is asked for
  const home = read('public/home.html');
  assert.equal((home.match(/s\.src = '\/mod\/lang\.js';/g) || []).length, 1, 'one place fetches it');
  assert.equal(/<script[^>]+lang\.js/.test(home), false, 'never by a tag every visit would follow');
  assert.match(home, /window\.location\.replace\('\/call'\);\s*return;\s*\}[\s\S]*withLang_\(function\(\)\{/, 'the ordinary visit has left before it is asked for');
  assert.ok(home.includes("window.S = { lang: load('hopeLang2') === 'sw' ? 'sw' : 'en' };"), 'English first there too');
  // the customer's page keeps its own few words (one small file for a slow line) and the same remembered choice
  const mk = read('public/mkopo.html');
  assert.ok(mk.includes("var LANG = load('hopeLang2') === 'sw' ? 'sw' : 'en';") && mk.includes("store('hopeLang2', LANG)"), 'English first, kept under the same name');
  // the Upload page loads it too (28 Dec): its own EN / SW, the same remembered choice, and nothing of an upload passes through it
  const up = read('public/upload.html');
  assert.match(up, /<script src="\/mod\/lang\.js"><\/script>[\s\S]*<style>/, 'loaded in the head, before anything is drawn');
  assert.ok(up.includes("try { if (localStorage.getItem('hopeLang2') === 'sw') S.lang = 'sw'; }"), 'anything but a remembered Swahili is English');
  assert.match(up, /\$\('langBtn'\)\.onclick = function\(\)\{\s*S\.lang = S\.lang === 'sw' \? 'en' : 'sw';\s*try \{ localStorage\.setItem\('hopeLang2', S\.lang\); \}/);
  assert.equal((up.match(/fetch\(apiBase \+ '\/api\/upload'/g) || []).length, 1, 'one place still posts an upload');
  assert.equal(/\bLX\./.test(up.slice(up.indexOf('function sendInSlices_('), up.indexOf('function sendInSlices_(') + 4000)), false, 'and it asks nothing of the cutter');
  for (const f of ['api/call.js', 'api/upload.js', 'api/portal.js', 'api/_lib/call-core.js', 'api/_lib/portal-core.js', 'server.js']) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    assert.equal(/language-cut|mod\/lang\.js|by-hand\.json/.test(read(f)), false, f + ' knows nothing of the cutter: the server writes its messages as before, and they are cut on the page');
  }
  assert.equal(/\bfetch\(|XMLHttpRequest|sendBeacon|importScripts/.test(SRC.replace(/\/\*LX-DATA-BEGIN\*\/[\s\S]*?\/\*LX-DATA-END\*\//, '')), false, 'the file asks nothing of any server');
});

test('WHAT THE PAGE READS BACK IS NOT A WORD OF A LANGUAGE, and the file knows every place a text is shown', () => {
  const app = read('public/app.html');
  assert.match(app, /var open = document\.getElementById\('soState'\)\.classList\.contains\('ok'\);/, 'the system-open chip is read by its colour, not by the word on it');
  assert.match(app, /var shown = document\.getElementById\('hlState'\)\.classList\.contains\('ok'\);/, 'the helpline chip too');
  const pages = ['public/app.html', 'public/upload.html', ...fs.readdirSync(path.join(ROOT, 'public/mod')).filter((f) => f.endsWith('.js') && f !== 'lang.js' && f !== 'claudian.js').map((f) => 'public/mod/' + f)];
  for (const f of pages) {
    assert.equal(/\.(textContent|innerText)\s*(===|==|!==|!=)\s*['"]/.test(read(f)), false, f + ': a drawn text is compared with a written one; it is cut to the switch\'s language before anybody reads it back');
    assert.equal(/\.(textContent|innerText)\.(indexOf|includes|startsWith|endsWith|match)\(\s*['"\/]/.test(read(f)), false, f + ': a drawn text is searched for a written one');
  }
  // the reader of the sources joins the words of a line the way the page does: the same inline tags
  assert.deepEqual(LX.INLINE.split(' ').sort(), [...INLINE].sort(), 'public/mod/lang.js and tools/language-audit/html.mjs name the same inline tags');
  assert.deepEqual(LX.SHOWN, ['title', 'placeholder', 'aria-label', 'alt']);
  // the heading of a group inside a drop-down list is shown text too (the audit log's role groups were left in both languages)
  assert.match(SRC, /var ATTRS = '[^']*optgroup\[label\],option\[label\]';/);
  assert.match(SRC, /attributeFilter: api\.SHOWN\.concat\(\['value', 'label', 'data-lx'\]\)/);
  assert.match(SRC, /fr\.readAsArrayBuffer\(blob\)/, 'a download is read as bytes, so its UTF-8 mark is kept (a text read drops it and Excel garbles the file)');
  assert.match(SRC, /ignoreBOM: true/);
  // the hint inside a comment box is shown text (the box itself, what somebody types, stays in NEVER)
  assert.match(SRC, /if \(el\.nodeName !== 'TEXTAREA'\) return langOf\(el\);/);
  assert.match(SRC, /function attrsOf\(el\) \{ var l = attrLang\(el\);/);
  // a text a style rule draws is not in the page's text: each is written in the file in its two halves
  const cssText = (t) => t.replace(/\\([0-9a-fA-F]{1,6}) ?/g, (m, h) => String.fromCodePoint(parseInt(h, 16)));     // a style sheet writes "..." as \2026
  const drawnByCss = [...app.matchAll(/content:\s*(['"])((?:(?!\1).)*[A-Za-z]{3,}(?:(?!\1).)*)\1/g)].map((m) => cssText(m[2]));
  for (const t of drawnByCss) {
    if (!t.includes(' / ')) continue;
    assert.ok(LX.CSS.some((r) => t === r[1] + ' / ' + r[2]), 'a style rule draws a two-language text the file does not know: ' + t + ' (add it to CSS in public/mod/lang.js)');
  }
  assert.ok(LX.CSS.every((r) => app.includes(r[0].replace(/::after|::before/, ''))), 'every style rule the file rewrites is still in the page');
  // the questions a button asks and the files the page writes go through it
  assert.match(SRC, /\['confirm', 'prompt', 'alert'\]\.forEach/);
  assert.match(SRC, /w\.download = function \(blob, name\)/);
  assert.match(SRC, /w\.exportBoard = function \(id\)/);
  assert.match(app, /function download\(blob, name\)\{/);
  assert.match(app, /function exportBoard\(id, kind\)\{/);
});

test('t() is never called where the name t means something else: a local t would shadow the translator and stop that screen drawing', () => {
  const files = ['public/app.html', ...fs.readdirSync(path.join(ROOT, 'public', 'mod')).filter((f) => f.endsWith('.js') && f !== 'lang.js').map((f) => 'public/mod/' + f)];
  const hits = [];
  let calls = 0;
  const declaresT = (fn) => {
    if (fn.params.some((p) => p.type === 'Identifier' && p.name === 't')) return true;
    let found = false;
    const walk = (n) => {
      if (found || !n || typeof n !== 'object') return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      if (/Function/.test(n.type || '')) { if (n.type === 'FunctionDeclaration' && n.id && n.id.name === 't') found = true; return; }
      if ((n.type === 'VariableDeclarator' && n.id.name === 't') || (n.type === 'CatchClause' && n.param && n.param.name === 't')) found = true;
      for (const k of Object.keys(n)) walk(n[k]);
    };
    walk(fn.body);
    return found;
  };
  for (const f of files) {
    const src = read(f);
    const codes = f.endsWith('.html') ? [...src.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]) : [src];
    for (const code of codes) {
      const visit = (n, shadowed) => {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) { n.forEach((x) => visit(x, shadowed)); return; }
        if (/Function/.test(n.type || '') && !shadowed) shadowed = declaresT(n);
        if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 't' && n.arguments[0] && n.arguments[0].type === 'Literal' && typeof n.arguments[0].value === 'string') {
          calls += 1;
          if (shadowed) hits.push(f + ': ' + n.arguments[0].value);
        }
        for (const k of Object.keys(n)) visit(n[k], shadowed);
      };
      visit(acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' }), false);
    }
  }
  assert.ok(calls > 40, 'the calls are really read: ' + calls);
  assert.deepEqual(hits, []);
});

test('A WORD OR A UNIT BOTH HALVES LEAN ON IS NOT SWALLOWED BY ONE OF THEM, and a label that is not two languages is left as it is', () => {
  // each was shown with a word missing in one language until it was written out in by-hand.json
  assert.deepEqual([en('Tokens ndani / in'), sw('Tokens ndani / in')], ['Tokens in', 'Tokens ndani']);
  assert.deepEqual([en('TZS / siku'), sw('TZS / siku')], ['TZS/day', 'TZS/siku']);
  assert.equal(en('Early collection % leo / today (initial sheet)'), 'Early collection % today (initial sheet)');
  assert.equal(en('Early collection % mwezi huu / month to date'), 'Early collection % month to date');
  assert.equal(en('Imekatwa (HR) / Deducted'), 'Deducted (HR)');
  assert.equal(en('Kiasi (TZS) / Amount'), 'Amount (TZS)');
  assert.equal(en('HOPE Calls: nani anaingia na Staff ID / Who signs in with a staff ID'), 'HOPE Calls: Who signs in with a staff ID');
  // the owner's own label on the phone's customer card: status and disbursement date, not two languages
  assert.deepEqual([cen('Status / Disb'), csw('Status / Disb')], ['Status / Disb', 'Status / Disb']);
});

