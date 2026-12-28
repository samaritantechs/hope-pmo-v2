/* THE SWAHILI TABLES (handbook Part 338): the ONE reader of the tables the screens draw their second language from.

   The owner, 28 Dec 2026: "Have the headers in English only and I fact build the Sw and English tables so someone who needs sw the top switch should
   work. And that's how simple I'll be determining which vocabs to change" ... "The language issue is a whole system issue.. so going foward we really
   have a two language standard that's not mixed but my loan vocabs in English shouldn't change".

   A screen that has been brought to one language at a time writes ENGLISH where the words are used, through the core's t('...'), and its file carries the
   Swahili of each phrase in a table:

       public/app.html        var STR = { sw: { ... }, en: { ... } }     the shared frame (the list card), and three older named messages
       public/mod/<name>.js   words_({ 'English phrase': 'Swahili', ... })   the screen's own words

   readTables(root) reads them all, WITHOUT running the page: a table is a plain literal of quoted phrases (checked here: anything else in it is an
   error), so it is evaluated as data. The language audit builds its rows from this (vocabulary.mjs: a table's entry is a Swahili + English pair, and the
   places the English is used are where the pair is shown) and test/language-standard.test.mjs holds the standard on it (one English phrase has one
   Swahili in the whole system; the owner's loan words are the same in both; a phrase asked of t() has its Swahili). A new page or module is read by
   itself: every .js under public/mod/, the pages listed below, and whatever calls words_(. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

/** Where the string that opens at `i` ends (the index after its closing quote). */
function stringEnd(src, i) {
  const q = src[i];
  for (let j = i + 1; j < src.length; j++) {
    if (src[j] === '\\') { j++; continue; }
    if (src[j] === q) return j + 1;
    if (src[j] === '\n' && q !== '`') break;
  }
  throw new Error('a string that does not end, at ' + i);
}

/** The object literal that opens at `open` (the index of its "{"): its text, with strings and comments stepped over. */
export function literalAt(src, open) {
  if (src[open] !== '{') throw new Error('no literal opens at ' + open);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === "'" || c === '"' || c === '`') { i = stringEnd(src, i) - 1; continue; }
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; if (i < 1) break; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (!depth) return src.slice(open, i + 1); }
  }
  throw new Error('a literal that does not close, from ' + open);
}

/** A table is DATA: quoted phrases, plain keys, braces, colons and commas. Anything else (a call, a variable, a sum) is refused, so reading it runs nothing. */
export function plainLiteral(lit) {
  let rest = '';
  for (let i = 0; i < lit.length; i++) {
    const c = lit[i];
    if (c === "'" || c === '"') { i = stringEnd(lit, i) - 1; rest += '""'; continue; }
    if (c === '/' && lit[i + 1] === '/') { const e = lit.indexOf('\n', i); i = e < 0 ? lit.length : e; continue; }
    if (c === '/' && lit[i + 1] === '*') { i = lit.indexOf('*/', i) + 1; continue; }
    rest += c;
  }
  return /^(?:\s|[{}:,]|""|[A-Za-z_$][\w$]*(?=\s*:))*$/.test(rest);
}

const lineAt = (src, i) => src.slice(0, i).split('\n').length;
const quoted = (k) => "'" + k.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";

/** The files a table may live in: the pages, and every module of the portal. */
export function tableFiles(root) {
  const pub = path.join(root, 'public');
  const pages = fs.readdirSync(pub).filter((f) => /\.(html|js)$/.test(f)).map((f) => 'public/' + f);
  const mods = fs.readdirSync(path.join(pub, 'mod')).filter((f) => /\.js$/.test(f)).map((f) => 'public/mod/' + f);
  return [...pages, ...mods].sort();
}

/**
 * Every table of the system.
 *   entries: [{ en, sw, key, file, line }]   one for each phrase of each table (`key` is what t() is asked with; `en` is the English it shows)
 *   ranges:  [{ file, from, to }]            the lines each table stands on (the audit does not read a table's own strings as screen text twice)
 *   errors:  [text]                          a table that is not a plain literal, or cannot be read
 */
export function readTables(root) {
  const out = { entries: [], ranges: [], errors: [] };
  const take = (file, src, open, enOf) => {
    let lit;
    try { lit = literalAt(src, open); } catch (e) { out.errors.push(file + ':' + lineAt(src, open) + ': ' + e.message); return; }
    const from = lineAt(src, open);
    if (!plainLiteral(lit)) { out.errors.push(file + ':' + from + ': a table of words holds something that is not a quoted phrase'); return; }
    let obj;
    try { obj = vm.runInNewContext('(' + lit + ')'); } catch (e) { out.errors.push(file + ':' + from + ': ' + e.message); return; }
    out.ranges.push({ file, from, to: lineAt(src, open + lit.length - 1) });
    return { obj, lit, from, lineOfKey: (k) => { const at = lit.indexOf(quoted(k)); return at < 0 ? from : lineAt(src, open + at); }, enOf };
  };
  for (const file of tableFiles(root)) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    // the core's own table: STR = { sw: {...}, en: {...} }. A key that en names too is an older NAMED message (its English is en's); any other key is the English itself.
    const core = /\bvar STR = \{/.exec(src);
    if (core) {
      const t = take(file, src, core.index + core[0].length - 1);
      if (t) {
        const sw = t.obj.sw || {}, en = t.obj.en || {};
        for (const k of Object.keys(sw)) out.entries.push({ key: k, en: Object.prototype.hasOwnProperty.call(en, k) ? en[k] : k, sw: sw[k], named: Object.prototype.hasOwnProperty.call(en, k), file, line: t.lineOfKey(k) });
        for (const k of Object.keys(en)) if (!Object.prototype.hasOwnProperty.call(sw, k)) out.errors.push(file + ':' + t.from + ': the named message "' + k + '" has English and no Swahili');
      }
    }
    // a screen's own words: words_({ ... }), wherever it is called (the definition "function words_(" is not a call)
    for (const m of src.matchAll(/(^|[^\w$.])words_\(\s*\{/g)) {
      if (/function\s*$/.test(src.slice(Math.max(0, m.index - 12), m.index + m[1].length))) continue;
      const open = m.index + m[0].length - 1;
      const t = take(file, src, open);
      if (!t) continue;
      for (const k of Object.keys(t.obj)) out.entries.push({ key: k, en: k, sw: t.obj[k], named: false, file, line: t.lineOfKey(k) });
    }
  }
  return out;
}

/** The owner's loan words (data/loan-words.json): the words that read the same in both languages. */
export function loanWords(root) {
  return JSON.parse(fs.readFileSync(path.join(root, 'tools/language-audit/data/loan-words.json'), 'utf8')).words;
}

/** The loan words that stand in `text` as whole words, whatever their case. */
export function loanWordsIn(text, words) {
  return words.filter((w) => new RegExp('(^|[^A-Za-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z]|$)', 'i').test(String(text)));
}

/** The helpers that hand their FIRST argument to the core's t() (test/language-standard.test.mjs holds that each one does): a phrase given to one of them is asked of t(). */
export const T_HELPERS = ['bonusT_'];

/** Every phrase a file asks the core's t() for, written as a quoted text: t('...') and the helpers that hand their first argument to it. */
export function askedOf(src, helpers = T_HELPERS) {
  const names = ['t', ...helpers].map((n) => n.replace(/[$]/g, '\\$&')).join('|');
  const out = [];
  for (const m of src.matchAll(new RegExp('(?:^|[^\\w$.])(?:' + names + ")\\(\\s*'((?:[^'\\\\\\n]|\\\\.)*)'", 'g'))) {
    let key;
    try { key = vm.runInNewContext("'" + m[1] + "'"); } catch (e) { continue; }   // not a plain text: not a phrase
    if (/[A-Za-z]/.test(key)) out.push({ key, at: m.index });                       // t('...') in a note is not a phrase
  }
  return out;
}
