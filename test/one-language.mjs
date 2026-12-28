/* ONE LANGUAGE AT A TIME, HELD ON WHAT A LIST REALLY HANDS THE LIST CARD (handbook Part 338).
 *
 * test/language-standard.test.mjs holds the tables and the core page. This holds a SCREEN, and it is shared by the tests of the screens that have been
 * brought over. Everything a list hands the list card as words is collected once with the page in English and once in Swahili: each heading, each cell a
 * column works out by itself (`get`), the line under the list and the control on the list's title line. The two collections must differ by the tables and
 * by nothing else:
 *
 *   - no piece joins two languages (" / ");
 *   - a piece that is a phrase of the tables reads as that phrase's Swahili after the switch (with the same figures in it);
 *   - a piece that is not a phrase of the tables is data (a name, a role, a figure, a level's own word) and reads the same in both, and it is never some
 *     phrase's Swahili written in for both languages.
 *
 * A phrase asked of t() that NO table knows looks like data here (it reads the same in both): the standard's own test reads every t('...') for that.
 *
 * Why it exists: on the day the lists were brought over, a deliberate mistake that put one cell's word and one line under a list back in two languages was
 * seen by no test. The pins on single headings could not see it; a comparison of the two drawings does, for every heading, cell and line at once.
 *
 * SINCE HANDBOOK PART 340 THE SAME COMPARISON HOLDS EVERYTHING ELSE A SCREEN SAYS, not its list alone: what it draws above the list (HEAD) and under it
 * (S.tail), the card a row opens, what it tells the person (a toast) and what it asks them (a question):
 *
 *   - `htmlWords` reads a drawing as its words: every text between two tags, and every word an attribute says to a person (a tip, a label a screen reader
 *     speaks, the grey text of an empty box); what the page escaped is read back as the person reads it;
 *   - `textWords` is a sentence that is no drawing (a toast, a question);
 *   - `standIns` tells apart the parts of the page tests' stand-ins for the core's counter and fold, which print them with a | between;
 *   - what fills a place in a phrase may itself be a phrase ("{s}: the source is missing" with the source's name): it is said in Swahili too;
 *   - a mark before a sentence (an emoji, a warning sign) is set aside like the count after a word; but a piece is asked AS IT STANDS first, and only one
 *     that is no phrase has its count and its mark set aside ("— points" is "{n} points" with nothing to count, not a dash before a word that no table knows);
 *   - the list card's own count of rows ("5 / 5": two figures and nothing else) is figures, not two languages joined (the real-browser check of the same
 *     screens, tools/browser-checks/portal-language-screens.mjs, reads the real list card, which prints it);
 *   - a text the SERVER wrote (the reason of a refused save, still in two languages: the next step of the owner's order) is named by the caller, word for
 *     word, and is the one thing let through with both languages in it: it must still read the same on both sides of the switch;
 *   - a text that could be two phrases ("of 3 listed" is "of {n} listed", and also "{n} listed" filled with "of 3") is held to the one that leaves the
 *     least to be filled in: without that, a word left in English would pass as part of a figure;
 *   - a caller can ask WHICH phrases were compared (`opts.seen`), and so hold that every phrase of a screen's table was really drawn in both languages
 *     (test/one-language-screens.test.mjs does, for the three Weekly bonus screens). */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readTables } from '../tools/language-audit/tables.mjs';

const TB = readTables(fileURLToPath(new URL('..', import.meta.url)));
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = s => (s.match(/\{\w+\}/g) || []).map(x => x.slice(1, -1));
/** A phrase as a pattern: what the system fills in ({n}) is anything. */
const pattern = s => new RegExp('^' + s.split(/(\{\w+\})/).map(p => (/^\{\w+\}$/.test(p) ? '(.+?)' : rx(p))).join('') + '$');
const fill = (s, ns, vals) => s.replace(/\{(\w+)\}/g, (m, n) => (ns.indexOf(n) < 0 ? m : vals[ns.indexOf(n)]));
const fixed = s => s.replace(/\{\w+\}/g, '').length;   // how much of a phrase is its own words (what is filled in aside)
const PHRASES = TB.entries.map(e => ({ en: e.en, sw: e.sw, enRe: pattern(e.en), swRe: pattern(e.sw), enFixed: fixed(e.en), swFixed: fixed(e.sw) }));
/** The phrases a text is, by the pattern asked for: of several, only those that leave the least to be filled in. */
function phrasesOf(text, re, weight) {
  let best = -1; const out = [];
  for (const p of PHRASES) {
    const m = p[re].exec(text);
    if (!m) continue;
    if (p[weight] > best) { best = p[weight]; out.length = 0; }
    if (p[weight] === best) out.push([p, m]);
  }
  return out;
}

/** Every Swahili the tables give an English text (a phrase with figures in it keeps them). What fills a place may itself be a phrase of the tables (the name of
    a source inside a sentence about it, a ladder's name inside "Saved: ..."): then the fill is said in Swahili too, and left in English it is not this phrase's
    Swahili. */
export function swahiliOf(text, depth = 0, seen = null) {
  const out = new Set();
  for (const [p, m] of phrasesOf(text, 'enRe', 'enFixed')) {
    if (seen) seen.add(p.en);
    let fills = [[]];
    for (const v of m.slice(1)) {
      const inner = depth < 2 ? swahiliOf(v, depth + 1, seen) : new Set();
      const said = inner.size ? [...inner] : [v];
      fills = fills.flatMap(f => said.map(x => [...f, x]));
    }
    const ns = names(p.en);
    for (const f of fills) out.add(fill(p.sw, ns, f));
  }
  return out;
}
/** Every English phrase whose Swahili a text is. */
export function englishOf(text) {
  const out = new Set();
  for (const [p, m] of phrasesOf(text, 'swRe', 'swFixed')) out.add(fill(p.en, names(p.sw), m.slice(1)));
  return out;
}
/** The English phrases of the tables that stand in the files named (as the tables' reader names them: 'public/mod/bonus.js'). */
export function phrasesIn(files) { return TB.entries.filter(e => files.indexOf(e.file) >= 0).map(e => e.en); }

/** What a screen has handed the list card as words, in the language the page is in NOW. `extra` are rows made up to reach every word a cell can say
    (a status nobody of the fixture has): every column that works its cell out is asked about them too. */
export function listWords(S, extra = []) {
  const out = [], rows = [...(S.rows || []), ...extra];
  for (const c of S.cols || []) {
    out.push({ what: 'the heading of "' + c.key + '"', text: c.label });
    if (typeof c.get !== 'function') continue;
    rows.forEach((r, i) => { let v; try { v = c.get(r); } catch (e) { v = ''; } out.push({ what: 'the "' + c.key + '" cell of row ' + (i + 1), text: v }); });
  }
  out.push({ what: 'the line under the list', text: S.foot });
  out.push({ what: 'the control on the title line', text: S.listHead });
  return out;
}

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const unescaped = s => s.replace(/&(?:amp|lt|gt|quot|#39);/g, m => ENT[m]);
/** The page tests' stand-ins print a counter as <kpi>label|value|line under it|class</kpi> and a fold as <fold id="...">title|line beside it|what it holds</fold>:
    the parts are told apart here, so that each is a piece of its own (only those bars are touched: a sentence may hold a | of its own). */
export function standIns(html) {
  return String(html == null ? '' : html)
    .replace(/<kpi>([^<]*)<\/kpi>/g, (m, inner) => '<kpi>' + inner.split('|').join('<i></i>') + '</kpi>')
    .replace(/(<fold id="[^"]*">)([^|<]*)\|([^|<]*)\|/g, '$1$2<i></i>$3<i></i>');
}
/** A drawing as the words a person meets in it, in the order they stand: the text between two tags, and what a tag says by itself (title, aria-label,
    placeholder). What the page escaped is read back. One entry, its parts already apart: a part is never cut at a < that was a letter of the text. */
export function htmlWords(what, html) {
  const parts = [];
  for (const m of standIns(html).matchAll(/<([^>]*)>|([^<]+)/g)) {
    if (m[2] !== undefined) { parts.push(unescaped(m[2])); continue; }
    for (const a of m[1].matchAll(/\s(?:title|aria-label|placeholder)="([^"]*)"/g)) parts.push(unescaped(a[1]));
  }
  return { what, parts };
}
/** A sentence that is no drawing (what a toast says, what a question asks): one entry of one part. */
export function textWords(what, text) { return { what, parts: [String(text == null ? '' : text)] }; }

const piecesOf = w => (w.parts ? w.parts.flatMap(p => String(p).split(/ \u00b7 /)) : String(w.text == null ? '' : w.text).split(/<[^>]*>| \u00b7 /)).map(s => s.trim()).filter(Boolean);
const shown = w => (w.parts ? w.parts.join(' | ') : w.text);
const COUNT = / \((\d[\d,]*)\)$/;   // "MANAGER (2)", "All roles (6)": the count a control prints after a word
const MARK = /^[^\p{L}\p{N}\s"'(\[{]+\s+(?=\S)/u;   // a mark before the words: an emoji on a card's title, a warning sign before a note, the arrow before a figure
const joined = s => / \/ /.test(s) && !/^\d[\d,]* \/ \d[\d,]*$/.test(s);   // two languages joined in one piece; "5 / 5" alone is the list card's count of rows

/** Holds the two collections to the rule above; answers how many pieces the switch really changed (so that a caller can see the comparison was not empty).
    `opts.server` names, word for word, each text the SERVER wrote into what is compared (the reason of a refused save): it alone may hold two languages, and it
    is held to reading the same on both sides. A text named there that is found nowhere fails: a list of things let through must not outlive what it let through.
    `opts.seen` (a Set) is given every phrase of the tables that was compared, the ones filled into another phrase too. */
export function oneLanguage(enWords, swWords, label, opts = {}) {
  assert.equal(enWords.length, swWords.length, label + ': the same things are drawn in both languages');
  let changed = 0;
  const server = (opts.server || []).map(String), met = new Set();
  const lifted = s => { server.forEach((x, k) => { if (x && s.indexOf(x) >= 0) { s = s.split(x).join('\u00a7' + (k + 1)); met.add(k); } }); return s; };
  enWords.forEach((a, i) => {
    const b = swWords[i];
    assert.equal(a.what, b.what, label + ': the same thing in the same place');
    const pa = piecesOf(a), pb = piecesOf(b);
    assert.equal(pa.length, pb.length, label + ', ' + a.what + ': as many pieces in one language as in the other: ' + JSON.stringify([shown(a), shown(b)]));
    pa.forEach((en, j) => {
      let sw = pb[j];
      const where = ' (' + label + ', ' + a.what + ': ' + JSON.stringify(en) + ' and ' + JSON.stringify(sw) + ')';
      en = lifted(en); sw = lifted(sw);
      assert.ok(!joined(en) && !joined(sw), 'two languages are joined in one piece' + where);
      // The piece as it stands is asked first ("— points" is "{n} points" with nothing to count); only a piece that is no phrase has its count and its mark set aside.
      let want = swahiliOf(en, 0, opts.seen || null);
      const ca = COUNT.exec(en), cb = COUNT.exec(sw);
      if (!want.size && ca && cb && ca[1] === cb[1]) { en = en.slice(0, ca.index); sw = sw.slice(0, cb.index); want = swahiliOf(en, 0, opts.seen || null); }
      const ma = MARK.exec(en), mb = MARK.exec(sw);
      if (!want.size && ma && mb && ma[0] === mb[0]) { en = en.slice(ma[0].length); sw = sw.slice(mb[0].length); want = swahiliOf(en, 0, opts.seen || null); }
      if (want.size) {
        assert.ok(want.has(sw), 'a phrase of the tables reads as its Swahili after the switch: ' + JSON.stringify([...want]) + where);
        if (sw !== en) changed++;
        return;
      }
      assert.equal(sw, en, 'what is not a phrase of the tables is data, and data reads the same in both languages' + where);
      assert.deepEqual([...englishOf(en)].filter(x => x !== en), [], 'a phrase\'s Swahili is drawn in the English view' + where);
    });
  });
  server.forEach((x, k) => assert.ok(met.has(k), label + ': a text named as the server\'s was drawn nowhere: ' + JSON.stringify(x)));
  return changed;
}
