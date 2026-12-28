#!/usr/bin/env node
// THE TABLES OF THE ONE CUTTER, made from the sources: the portal's (public/mod/lang.js) and HOPE Calls' (written into public/call.html).
//
//   node tools/language-cut/build.mjs            writes both tables and says what they hold
//   node tools/language-cut/build.mjs --check    writes nothing; exit 1 when a table in a file is not the one the sources give
//   node tools/language-cut/build.mjs --out DIR  also writes the lists a person reads (every pair, what was left alone and why; the Calls page's under DIR/calls)
//
// HOPE Calls gets no second file to fetch (an officer's phone would pay a round trip on every open, and the offline copy of the page would
// not have it): the same cutter, its comments taken out, with a table of only what that page, its modules and the messages of the phone's
// own door can show, stands inside the page between /*LX-CALLS-BEGIN*/ and /*LX-CALLS-END*/.
//
// What it does, in order:
//   1. reads every text the portal can draw (its page, its modules, the server's messages): tools/language-cut/read.mjs;
//   2. for each, finds the Swahili half and the English half and their exact edges: tools/language-cut/pairs.mjs, which asks the
//      audit's own splitter, then the texts written out by hand (data/by-hand.json);
//   3. writes the table: a pair with no value inside as two numbers, a pair with values as a pattern, the English of a text that
//      is Swahili only;
//   4. REPLAYS every text through the cutter itself, in both languages, and holds the result to what step 2 meant. A text the
//      cutter would cut differently is kept whole in the table (W) when it has no value inside, and is refused otherwise.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';
import { sourceFiles, runsOfFile, shown } from './read.mjs';
import { analyse, kindOf, looseOf, readMarked, markOf, hasLetter, SEP } from './pairs.mjs';
import { scanAll } from '../language-audit/surfaces.mjs';
import { decideAll } from '../language-audit/vocab.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../..');
export const TARGET = path.join(ROOT, 'public/mod/lang.js');
export const BY_HAND = path.join(HERE, 'data/by-hand.json');
const BEGIN = '/*LX-DATA-BEGIN*/', END = '/*LX-DATA-END*/';
export const ONE_LANGUAGE = ['api/_lib/claudian-faq.js'];

export const CALLS_TARGET = path.join(ROOT, 'public/call.html');
const CALLS_BEGIN = '/*LX-CALLS-BEGIN*/', CALLS_END = '/*LX-CALLS-END*/';
/* The phone takes one thing from the portal's own file (its points report, loaded on a tap): this is the one message of it that a phone can be sent. */
export const CALLS_ALSO = ['Jina la simu hii halijulikani. / This phone carries no name.'];
/* What a phone is never given, whatever file says it (the owner's orders, held by test/staff-words.mjs): a server text with such a word is not put in the phone's table. */
const PHONE_NEVER = /write[\s_-]?off|written[\s_-]?off|kufut|futwa|wo_amt|writtenOff|writeoff|usage access|data usage|data use\b|matumizi ya data|matumizi ya bando/i;
const AUDIT_ONLY = /direct[\s_-]?list|orodha ya moja kwa moja|thibitish|uthibitisho|confirmed|confirmation|left out of|leftOut|\baudit|ukaguzi/i;

/* The files of HOPE Calls: the page, what it loads, and the server files a phone's request reaches (api/call.js and what it imports, followed; not into the portal's own
   file, whose one phone message stands above, and not into the helper, whose words are drawn where the cutter does not look). points.js is the points report's own words. */
export function callsSources(root) {
  const seen = new Set(), todo = [path.join(root, 'api/call.js')];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f) || !fs.existsSync(f)) continue;
    seen.add(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from\s+|import\s*\(\s*)['"](\.[^'"]+)['"]/g)) {
      const next = path.resolve(path.dirname(f), m[1]);
      if (!/portal-core\.js$|claudian[^\\/]*\.js$/.test(next)) todo.push(next);
    }
  }
  const pages = ['public/call.html', 'public/mod/callextra.js', 'public/mod/fleetdriver.js', 'public/brand.js', 'api/_lib/points.js'].map((f) => path.join(root, f));
  return pages.concat([...seen].sort().filter((f) => !pages.includes(f)));
}
export const callsSkip = (run) => run.file.startsWith('api/') && (PHONE_NEVER.test(run.text) || (/writeoff\.js$/.test(run.file) && AUDIT_ONLY.test(run.text)));

/** The cutter file as Node reads it (a page script, not a module: it is handed a `module` to fill). */
export function loadCutter(src = fs.readFileSync(TARGET, 'utf8')) { const m = { exports: {} }; new Function('module', 'exports', src)(m, m.exports); return m.exports; }

/** The texts written out by hand (data/by-hand.json):
      cut      a text with its halves marked: "Sales % [[leo]] / [[today]], of the team's daily target"
      leave    a text that looks like two languages and is not: never cut
      loose    [first, second, 'L' | 'R' | 'LR']: a pair that may be cut with a word standing right before it, after it, or both
      say      a text written out in full: { "text": ["its Swahili", "its English"] }; null = as written
      english  a text that is Swahili only: { "text": "its English" } (the same as say with a null Swahili)
      drawn    the same as say, for a text the PAGE joins when it draws (a label and a word from two places of the code): seen
               in the real browser, so no source line holds it whole and the builder cannot ask whether a screen still writes it
      drawnCalls  the same, for HOPE Calls
      pairs    [first, second, '' | 'L' | 'R' | 'LR']: a pair the page joins from two fields ("Kifo" + " / " + "Death"); each
               half must still be a text some source writes
      terms    words of the work that the screens know in ONE form only (a follow-up status, a column the owner named): shown
               in that form in both languages, on purpose; each must still be written by a screen
      partial  a text whose Swahili says only part of its English: both languages read the English, so that nothing is lost
               (a Swahili half with fewer sentences and under two thirds of the length is taken so without being listed)
      terse    a text whose short Swahili says it all: never taken as partial
      edges    a text where one half of a pair runs across the edge of an element (a bold word, a link) and the other half does
               not, looked at by a person and right as it is read: what stands past the edge is that language's alone
      same     a text where a half ends (or begins) in a value the other half has no place of its own for, looked at by a person:
               the two places hold the same value. Where they do not, the text is written out instead (say) */
export function readByHand(file = BY_HAND) {
  const raw = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const cuts = new Map(), leave = new Set(raw.leave || []), say = new Map();
  for (const marked of raw.cut || []) { const { t, pairs } = readMarked(marked); if (cuts.has(t)) throw new Error('by hand: written twice: ' + t); cuts.set(t, pairs); }
  for (const [t, v] of Object.entries(raw.say || {})) say.set(t, [v[0] ?? 0, v[1] ?? 0]);
  for (const [t, en] of Object.entries(raw.english || {})) { if (say.has(t)) throw new Error('by hand: said twice: ' + t); say.set(t, [0, en]); }
  for (const t of leave) if (cuts.has(t) || say.has(t)) throw new Error('by hand: both left alone and written out: ' + t);
  for (const t of cuts.keys()) if (say.has(t)) throw new Error('by hand: both cut and written out in full: ' + t);
  const drawnOf = (o) => new Map(Object.entries(o || {}).map(([t, v]) => [t, [v[0] ?? 0, v[1] ?? 0]]));
  const drawn = drawnOf(raw.drawn), drawnCalls = drawnOf(raw.drawnCalls);
  for (const t of [...drawn.keys(), ...drawnCalls.keys()]) if (say.has(t) || cuts.has(t) || leave.has(t)) throw new Error('by hand: drawn, and also judged as a source text: ' + t);
  const isDrawn = (t) => drawn.has(t) || drawnCalls.has(t);
  // what kind of value each place of a written-out text takes (see HOLE_FREE in the cutter): a pair written out is a sentence in two
  // languages, its values are any words (f); words that are Swahili only are often short ("Siku {1}"), so their values are figures,
  // dates, names and codes in capitals (c) unless said otherwise here
  const kinds = new Map();
  const stretches = (t) => new Set(t.match(/(?:\{\d+\})+/g) || []).size;
  const setKind = (t, how, list) => { if (!(say.has(t) || isDrawn(t)) || !stretches(t)) throw new Error('by hand: ' + list + ', and not a written-out text with a value: ' + t); if (kinds.has(t)) throw new Error('by hand: the kind of its values is said twice: ' + t); kinds.set(t, how); };
  for (const t of raw.open || []) setKind(t, 'o'.repeat(stretches(t)), 'marked open');
  for (const t of raw.free || []) setKind(t, 'f'.repeat(stretches(t)), 'marked free');
  for (const [t, k] of Object.entries(raw.kinds || {})) { if (!/^[cfon]+$/.test(k) || k.length !== stretches(t)) throw new Error('by hand: kinds of ' + t + ' must be one letter (c, f, n or o) for each of its ' + stretches(t) + ' places'); setKind(t, k, 'given kinds'); }
  for (const t of [...say.keys(), ...drawn.keys(), ...drawnCalls.keys()]) if (stretches(t) && !kinds.has(t)) kinds.set(t, (t.includes(SEP) ? 'f' : 'c').repeat(stretches(t)));
  const terms = new Set(raw.terms || []);
  for (const t of terms) if (say.has(t) || isDrawn(t)) throw new Error('by hand: a term left as it is, and also written out: ' + t);
  // a written-out text with a place that is MEANT to read other texts of the screens (a line the page joins from parts): which ones
  const reads = new Map();
  for (const [t, list] of Object.entries(raw.reads || {})) { if (!(say.has(t) || isDrawn(t)) || !stretches(t)) throw new Error('by hand: reads, and not a written-out text with a value: ' + t); reads.set(t, new Set(list)); }
  const partial = new Set(raw.partial || []), terse = new Set(raw.terse || []);
  for (const t of partial) if (terse.has(t) || say.has(t) || isDrawn(t) || leave.has(t)) throw new Error('by hand: partial, and also judged another way: ' + t);
  return { cuts, leave, say, drawn, drawnCalls, terms, kinds, reads, partial, terse, edges: new Set(raw.edges || []), same: new Set(raw.same || []), pairs: raw.pairs || [], loose: raw.loose || [], used: new Set() };
}

/** Does this Swahili half say only part of its English? Fewer sentences and under two thirds of the length: the longer
    explanation was only ever written in English. Such a pair reads the English in both languages. */
export function saysPart(sw, en) {
  const bare = (s) => s.replace(/\{\d+\}/g, '').trim();
  const said = (s) => bare(s).split(/(?<=[.?!;])\s+|\s(?:[\u00b7\u2014\u2013]|--)\s|\n+/).filter((x) => /[A-Za-z]{3}/.test(x)).length;
  return said(en) > said(sw) && bare(sw).length < 0.66 * bare(en).length;
}

/** Places ({1}) filled with something a screen could put there. A value the analysis holds to be the same on both sides is
    filled the same; a place glued to a word is the kind of piece that is empty or brings its own sign (" · ...", "(...)"). */
export function sample(t, style, alias) {
  const off = new Array(t.length + 1); let s = '', last = 0, m; const re = /\{(\d+)\}/g;
  const AL = /[A-Za-z0-9\u00C0-\u024F]/;
  const fill = (id, at, len) => {
    const a = alias && alias.get('{' + id + '}'); if (a) id = a.slice(1, -1);
    // glued to a word, other places between them looked through ("GM{4}{5}")
    const before = t.slice(0, at).replace(/(?:\{\d+\})+$/, ''), after = t.slice(at + len).replace(/^(?:\{\d+\})+/, '');
    const gl = AL.test(before.slice(-1)), gr = AL.test(after.slice(0, 1));
    if (style === 'word') return gl || gr ? '' : 'Q' + id + 'X';       // capitals: a value such as a name or a code, which every kind of place takes
    return gl && gr ? '' : gl ? ' · ' + (40 + Number(id)) : gr ? (40 + Number(id)) + ' · ' : String(40 + Number(id));
  };
  while ((m = re.exec(t))) {
    for (let i = last; i <= m.index; i++) off[i] = s.length + (i - last);
    s += t.slice(last, m.index);
    const v = fill(m[1], m.index, m[0].length);
    for (let i = m.index + 1; i < m.index + m[0].length; i++) off[i] = s.length;
    s += v; last = m.index + m[0].length;
  }
  for (let i = last; i <= t.length; i++) off[i] = s.length + (i - last);
  s += t.slice(last);
  return { s, off };
}
/** What the pairs mean for a text, in one language. */
function meant(s, off, pairs, lang) {
  let out = '', pos = 0;
  for (const p of [...pairs].sort((x, y) => x.a - y.a)) {
    const keepFirst = p.enOnly ? !!p.enFirst : (lang === 'sw') !== !!p.enFirst;
    const [from, to] = keepFirst ? [off[p.b], off[p.d]] : [off[p.a], off[p.c]];
    out += s.slice(pos, from); pos = to;
  }
  return out + s.slice(pos);
}

const PARA = /\n[ \t]*\n/, PARA_ALL = /\s*\n[ \t]*\n\s*/g;
/** Places filled plainly, the same value for the same place in every text given. */
function plain(t, style) { return t.replace(/\{(\d+)\}/g, (all, id) => (style === 'word' ? 'Q' + id + 'X' : String(40 + Number(id)))); }
const holesIn = (t) => new Set(t.match(/\{\d+\}/g) || []);

/* One target's table. opts: files (the sources), skip(run) (texts not to be taken), also (texts taken besides), calls (HOPE Calls' own joined texts), byHand. */
export function build(root = ROOT, opts = {}) {
  const LX = loadCutter();
  const hand = readByHand(opts.byHand);
  const drawn = opts.calls ? hand.drawnCalls : hand.drawn;
  const { L } = decideAll(scanAll(root), new Set());

  // 1. the texts, and the pieces of them that stand between " · "
  const texts = new Map(), piecesSeen = new Set();
  const runs = (opts.files || sourceFiles(root)).flatMap((file) => runsOfFile(root, file)).filter((run) => !opts.skip || !opts.skip(run))
    .concat((opts.also || []).map((text) => ({ text, file: 'also', line: 0, kind: 'plain' })));
  for (const run of runs) {
    const { t, marks } = shown(run.text);
    if (t.length < 3 || !hasLetter(t)) continue;
    let e = texts.get(t);
    if (!e) { texts.set(t, e = { where: [], kinds: new Set(), marks, marksAll: [], files: new Set() }); if (t.includes(' · ')) for (const piece of t.split(' · ')) piecesSeen.add(piece); }
    if (marks.length && !e.marksAll.some((m) => m.join() === marks.join())) e.marksAll.push(marks);
    e.files.add(run.file);
    if (e.where.length < 4) e.where.push(run.file + ':' + run.line);
    e.kinds.add(run.kind);
    if (run.kind === 'para') (e.of || (e.of = new Set())).add(shown(run.of).t);
    else if (PARA.test(run.text)) {
      // written in several paragraphs: the same text with a line break where each paragraph ends (the cutter knows it so)
      const tp = shown(run.text.replace(PARA_ALL, '\u0004')).t.replace(/^\u0004+|\u0004+$/g, '').replace(/\u0004/g, '\n');
      if (tp.includes('\n') && tp.length === t.length) e.tp = tp;
    }
  }

  // 2. their pairs
  const statics = new Map(), dynamics = new Map();
  const report = { pairs: [], irregular: [], left: [], lost: [], conflicts: [], whole: [], nested: [], extra: [], stale: [], unjudged: [], partial: [] };
  const meantOf = new Map();                      // text -> the pairs that are meant to be cut in it
  for (const [t, e] of texts) {
    if (hand.say.has(t)) continue;                // written out in full: step 5
    const hasSep = t.includes(SEP);
    // a paragraph of a text that a person marked as a whole is never read by itself
    if (e.kinds.size === 1 && e.kinds.has('para') && [...e.of].every((p) => hand.cuts.has(p))) continue;
    // a text in several paragraphs is read as a whole only where a person marked it so; else its paragraphs are read, each a
    // text of its own. A Swahili paragraph with no English in it is for a person to judge: is its English the paragraph below?
    if (e.tp && !hand.cuts.has(t) && ![...e.files].every((f) => ONE_LANGUAGE.includes(f))) {
      if (hand.leave.has(t)) { hand.used.add(t); continue; }
      if (e.tp.split('\n').some((p) => !p.includes(SEP) && L.cls(p).lang === 'sw')) {
        const res = analyse(t, L, hand);
        report.unjudged.push({ t, where: e.where[0], marked: (res.proposed || []).length ? markOf(t, res.proposed) : t, paragraphs: e.tp.split('\n').length });
      }
      continue;
    }
    if (e.tp && hand.cuts.has(t)) e.whole = true;
    // a file whose every text is ONE language (the helper's ready answers: a Swahili one and an English one, each naming labels
    // as the screens show them) holds no pair of its own; what the cutter does to a label named in it is listed as "extra"
    if ([...e.files].every((f) => ONE_LANGUAGE.includes(f))) { if (hand.cuts.has(t) || hand.leave.has(t)) hand.used.add(t); if (hasSep) meantOf.set(t, null); continue; }
    const res = analyse(t, L, hand);
    if (res.byHand || hand.leave.has(t)) hand.used.add(t);
    if (hand.leave.has(t)) e.leave = true;
    if (!hasSep && !res.byHand) {
      if ((res.proposed || []).length && !e.leave) report.unjudged.push({ t, where: e.where[0], marked: markOf(t, res.proposed) });
      if (e.leave) meantOf.set(t, []);
      continue;
    }
    for (const l of res.lost || []) report.lost.push({ t, where: e.where[0], why: l.why, first: l.r.sw, second: l.r.en });
    const ok = [], alias = new Map();
    for (const p of res.pairs) {
      const first = t.slice(p.a, p.b), second = t.slice(p.c, p.d);
      const sw0 = p.enFirst ? second : first, en0 = p.enFirst ? first : second;
      p.enOnly = hand.partial.has(t) || (!hand.terse.has(t) && saysPart(sw0, en0));
      if (p.enOnly) report.partial.push({ t, where: e.where[0], sw: sw0, en: en0 });
      if (p.noSlash || e.whole) { ok.push(p); report.pairs.push({ t, where: e.where[0], kind: e.whole ? 'paragraphs' : 'no slash', first, second, head: t.slice(0, p.a), tail: t.slice(p.d), notes: 'by hand' }); continue; }
      const k = kindOf(first, second), lo = looseOf(t, p);
      const flags = (lo.L ? LX.F_LOOSE_L : 0) | (lo.R ? LX.F_LOOSE_R : 0) | (p.enFirst ? LX.F_EN_FIRST : 0) | (p.enOnly ? LX.F_EN_ONLY : 0);
      if (k.kind === 'irregular') {
        if (res.byHand) { ok.push(p); continue; }                    // a person marked it: it is kept as a whole text
        report.irregular.push({ t, where: e.where[0], first, second, why: k.why }); continue;
      }
      // A value at the end of one half with no place of its own in the other is TAKEN for the same value. Where the two differ (a
      // label in each language, "Ramani kwa mteja / Directions to the customer") nothing would be cut: a person says which it is
      if (k.assume) {
        if (hand.same.has(t)) hand.used.add('same\n' + t);
        else report.conflicts.push({ t, where: e.where[0], why: 'a value ends (or opens) a half and the other half has no place of its own for it, so both are taken for one value: list the text under "same" if they are, or write it out (say)', first, second });
      }
      const key = k.first + '\n' + k.second, into = k.kind === 'static' ? statics : dynamics;
      if (k.same) for (const [x, y] of k.same) alias.set(x, y);
      const had = into.get(key);
      if (had && ((had.flags ^ flags) & LX.F_EN_FIRST)) report.conflicts.push({ t, where: e.where[0], why: 'the same pair is written both ways round', first, second });
      into.set(key, { first: k.first, second: k.second, flags: (had ? had.flags : 0) | flags, n: (had ? had.n : 0) + 1 });
      ok.push(p);
      report.pairs.push({ t, where: e.where[0], kind: k.kind + (k.assume ? '~' : ''), first, second, head: t.slice(0, p.a), tail: t.slice(p.d), enFirst: !!p.enFirst, notes: (p.notes || []).join(',') + (p.second ? ' second-look' : '') + (p.weak ? ' weak' : '') });
    }
    e.alias = alias;
    meantOf.set(t, ok);
    // An element's edge inside one half and not inside the other: is what stands past the edge that language's alone? A label in a
    // span with a link beside it ("Payment steps" and then a link that says SMS) is one line to the page; read as one half, the link
    // would lose its words in the other language. The builder cannot tell that from a bold word inside a sentence: a person says.
    const inside = (marks, a, b) => marks.filter((m) => m > a && m < b).length;
    if (ok.some((p) => e.marksAll.some((marks) => inside(marks, p.a, p.b) !== inside(marks, p.c, p.d)))) {
      if (hand.edges.has(t)) hand.used.add('edges\n' + t);
      else report.conflicts.push({ t, where: e.where[0], why: 'one half of a pair runs across the edge of an element and the other does not: mark its halves by hand (cut), write it out (say), or list it under "edges" when what stands past the edge is that language\'s alone' });
    }
    if (hasSep && !ok.length && !(res.lost || []).length && !e.leave) report.left.push({ t, where: e.where[0], why: res.left || 'no pair' });
  }
  for (const t of [...hand.cuts.keys(), ...hand.leave]) if (!hand.used.has(t)) report.stale.push(t);
  for (const t of [...hand.partial, ...hand.terse]) if (!texts.has(t)) report.stale.push('partial or terse: no source writes ' + t);
  for (const t of hand.edges) if (!hand.used.has('edges\n' + t)) report.stale.push('edges: no pair of this text has an uneven edge any more: ' + t);
  for (const t of hand.same) if (!hand.used.has('same\n' + t)) report.stale.push('same: no pair of this text takes two places for one value any more: ' + t);
  for (const q of hand.pairs) {                    // a pair the page joins from two fields
    if (!texts.has(q[0]) && !piecesSeen.has(q[0])) { report.stale.push('pairs: no source writes "' + q[0] + '"'); continue; }
    if (!texts.has(q[1]) && !piecesSeen.has(q[1])) { report.stale.push('pairs: no source writes "' + q[1] + '"'); continue; }
    if (/\{\d+\}/.test(q[0] + q[1])) { report.conflicts.push({ t: q[0] + SEP + q[1], where: '', why: 'a pair joined by the page holds no value' }); continue; }
    const key = q[0] + '\n' + q[1], had = statics.get(key), flags = (/L/.test(q[2] || '') ? LX.F_LOOSE_L : 0) | (/R/.test(q[2] || '') ? LX.F_LOOSE_R : 0);
    statics.set(key, { first: q[0], second: q[1], flags: (had ? had.flags : 0) | flags, n: (had ? had.n : 0) + 1 });
    report.pairs.push({ t: q[0] + SEP + q[1], where: 'by hand (joined by the page)', kind: 'static', first: q[0], second: q[1], head: '', tail: '', notes: 'pairs' });
  }
  for (const t of hand.terms) if (!texts.has(t) && !piecesSeen.has(t)) report.stale.push('terms: ' + t);
  for (const l of hand.loose) {                    // a pair that may stand inside a sentence
    const e = statics.get(l[0] + '\n' + l[1]);
    if (!e) { report.stale.push('loose: ' + l[0] + ' / ' + l[1]); continue; }
    e.flags |= (/L/.test(l[2]) ? LX.F_LOOSE_L : 0) | (/R/.test(l[2]) ? LX.F_LOOSE_R : 0);
  }

  // 3. the table
  const data = { v: 3, reach: 0, P: '', D: [], W: [], G: [], X: [], Y: [] };
  const P = [...statics.values()].map((x) => LX.encPair(x.first, x.second, x.flags)).sort();
  data.P = [...new Set(P)].join('');
  data.D = [...dynamics.values()].map((x) => [x.first, x.second, x.flags]).sort((x, y) => (x[0] + '\n' + x[1] < y[0] + '\n' + y[1] ? -1 : 1));
  let reach = 40;
  for (const x of statics.values()) reach = Math.max(reach, x.first.length, x.second.length);
  for (const x of dynamics.values()) reach = Math.max(reach, x.first.length + 120, x.second.length + 120);
  data.reach = Math.min(700, reach);
  for (const [t, v] of [...hand.say, ...drawn]) {
    if (!drawn.has(t) && !texts.has(t) && !piecesSeen.has(t)) continue;   // written out for the other target's screens only
    if (/\{\d+\}/.test(t)) data.Y.push(/[^f]/.test(hand.kinds.get(t)) ? [t, v[0], v[1], hand.kinds.get(t)] : [t, v[0], v[1]]);
    else data.X.push([LX.wholeKey(LX.hashOf(t)), t.length, v[0], v[1]]);
  }
  // the pattern that says most is tried first: "A: {1} · B: {2} / C" before "A: {1} / C", whose place would swallow "· B: {2}"
  const said = (t) => t.replace(/\{\d+\}/g, '').length;
  data.X.sort((x, y) => x[0] - y[0]); data.Y.sort((x, y) => said(y[0]) - said(x[0]) || (x[0] < y[0] ? -1 : 1));

  // 4. the replay: every text through the cutter itself, in both languages, held to what step 2 meant
  const wholes = new Map(), gens = new Map();
  const entryW = (t, pairs) => [t.length, ...pairs.flatMap((p) => [p.a, p.b, p.c, p.d, (p.enFirst ? LX.F_EN_FIRST : 0) | (p.enOnly ? LX.F_EN_ONLY : 0)])];
  const entryG = (t, pairs) => {
    const parts = []; let pos = 0;
    for (const p of pairs) { parts.push(t.slice(pos, p.a), t.slice(p.a, p.b), t.slice(p.b, p.c), t.slice(p.c, p.d)); pos = p.d; }
    parts.push(t.slice(pos));
    return [pairs.map((p) => String((p.enFirst ? 1 : 0) + (p.enOnly ? 2 : 0))).join(''), ...parts];
  };
  const setWG = () => {
    data.W = [...wholes.entries()].sort((x, y) => x[0] - y[0]).map(([k, v]) => [k, ...v]);
    data.G = [...gens.entries()].sort((x, y) => said(y[0]) - said(x[0]) || (x[0] < y[0] ? -1 : 1)).map(([, v]) => v);
  };
  const bothWays = report.conflicts;
  let last = { conflicts: [], extra: [], nested: [] };
  for (let round = 0; round < 4; round++) {
    setWG();
    const rt = LX.make({ ...data, X: [], Y: [] });
    last = { conflicts: [], extra: [], nested: [] };
    let added = 0;
    for (const [t, e] of texts) {
      if (hand.say.has(t) || !meantOf.has(t)) { if (!t.includes(SEP) || hand.say.has(t)) continue; }
      if (e.tp && !e.whole) continue;                               // read paragraph by paragraph: each paragraph is a text here
      const oneLang = meantOf.get(t) === null;
      const pairs = (meantOf.get(t) || []).slice().sort((x, y) => x.a - y.a), holes = /\{\d+\}/.test(t);
      // a text marked as a whole over several paragraphs is known with its paragraph breaks, and is put to the cutter with them
      const base = e.whole ? e.tp : t, real = (x) => (e.whole ? x.replace(/\n/g, '\n\n') : x);
      const key = holes ? base : LX.wholeKey(LX.hashOf(base)), kept = holes ? gens : wholes;
      for (const style of holes ? ['word', 'num'] : ['none']) {
        const { s, off } = sample(base, style, e.alias);
        let bad = null;
        for (const lang of ['sw', 'en']) {
          const want = real(meant(s, off, pairs, lang)), got = rt.cut(real(s), lang);
          if (want === got) continue;
          // a label named inside the half that stays is cut too: that is meant
          if (pairs.length && got.length < want.length && rt.cut(want, lang) === got) { last.nested.push({ t, where: e.where[0], lang, want, got }); continue; }
          bad = { lang, want, got }; break;
        }
        if (!bad) continue;
        if (!pairs.length && !e.leave) { last.extra.push({ t, where: e.where[0], ...bad, holes, oneLang }); break; }
        if (kept.has(key)) { last.conflicts.push({ t, where: e.where[0], why: 'the cutter reads it another way, also when the text is kept whole', ...bad }); break; }
        kept.set(key, holes ? entryG(base, pairs) : entryW(base, pairs)); added++;
        report.whole.push({ t, where: e.where[0], round, holes, ...bad });
        break;
      }
    }
    if (!added) break;
  }
  setWG();
  report.conflicts = [...bothWays, ...last.conflicts]; report.extra = last.extra; report.nested = last.nested;

  // 5. the texts written out in full: each must still be written by a screen, and must come out as written here
  const full = LX.make(data);
  for (const [t, v] of [...hand.say, ...drawn]) {
    if (!drawn.has(t) && !texts.has(t) && !piecesSeen.has(t)) { report.stale.push('say: ' + t); continue; }
    if (drawn.has(t) && texts.has(t)) { report.conflicts.push({ t, where: texts.get(t).where[0], why: 'marked as joined by the page ("drawn"), and a source writes it whole: mark it "say"' }); continue; }
    if ((texts.get(t) || {}).tp) { report.conflicts.push({ t, where: texts.get(t).where[0], why: 'a text in several paragraphs is marked as a cut ("cut"), not written out in full' }); continue; }
    const have = holesIn(t);
    for (const side of v) if (side !== 0) for (const h of holesIn(side)) if (!have.has(h)) report.conflicts.push({ t, where: '', why: 'written out with a value the text does not hold: ' + h });
    // a place for figures only refuses a word, and is meant to: it is tried with figures
    for (const style of have.size ? (/n/.test(hand.kinds.get(t) || '') ? ['num'] : ['word', 'num']) : ['none']) {
      const s = plain(t, style);
      for (const [i, lang] of [[0, 'sw'], [1, 'en']]) {
        const want = v[i] === 0 ? s : plain(v[i], style), got = full.cut(s, lang);
        if (want !== got) report.conflicts.push({ t, where: (texts.get(t) || { where: [''] }).where[0], why: 'written out in full, and the cutter says it another way', lang, want, got });
      }
    }
  }

  // 6. a text written out in full never undoes a cut: with the whole table, no text keeps a slash that its pairs alone take out
  const pairsOnly = LX.make({ ...data, X: [], Y: [] });
  const slashes = (x) => x.split(SEP).length - 1;
  for (const [t, e] of texts) {
    if (hand.say.has(t) || !(meantOf.get(t) || []).length || (e.tp && !e.whole)) continue;
    const base = e.whole ? e.tp : t, real = (x) => (e.whole ? x.replace(/\n/g, '\n\n') : x);
    check: for (const style of /\{\d+\}/.test(t) ? ['word', 'num'] : ['none']) {
      const s = real(sample(base, style, e.alias).s);
      for (const lang of ['sw', 'en']) {
        const want = pairsOnly.cut(s, lang), got = full.cut(s, lang);
        if (slashes(got) > slashes(want)) { report.conflicts.push({ t, where: e.where[0], why: 'a text written out in full reads this text another way, and leaves a slash that its pairs take out', lang, want, got }); break check; }
      }
    }
  }

  // 7. a text written out with a place for a value reads its own text only: "Siku {1}" (Day 3) never takes "Siku ya kiongozi = ...".
  //    Its own: the same words with other places ("email haikutumwa: {3}{4}"), the same words with a figure in each place
  //    ("mf. -250000"), and what the by-hand file says it is meant to read
  const canon = (t) => { const ids = new Map(); return t.replace(/\{(\d+)\}/g, (a, id) => { if (!ids.has(id)) ids.set(id, ids.size + 1); return '{' + ids.get(id) + '}'; }); };
  const bare = (t) => t.replace(/\{\d+\}/g, '');
  const rxEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const figures = (p, s) => { const m = new RegExp('^' + p.split(/(?:\{\d+\})+/).map(rxEsc).join('(.*?)') + '$').exec(s); return !!m && m.slice(1).every((v) => /^[-+\u2212\d.,:%\/ \u2013]*$/.test(v)); };
  const written = new Set([...hand.say.keys(), ...drawn.keys()].map(canon));
  const foreignSeen = new Set(), readsUsed = new Set();
  for (const [t, e] of texts) {
    for (const u of new Set([t, ...t.split(' \u00B7 ')])) {
      if (u.length < 2 || written.has(canon(u))) continue;
      for (const style of /\{\d+\}/.test(u) ? ['word', 'num'] : ['none']) {
        const s = sample(u, style, e.alias).s, p = full.who(s);
        if (p === undefined || !/\{\d+\}/.test(p) || canon(p) === canon(u) || bare(p) === bare(u) || foreignSeen.has(p + '\n' + u)) continue;
        foreignSeen.add(p + '\n' + u);
        if (hand.reads.has(p) && hand.reads.get(p).has(u)) { readsUsed.add(p + '\n' + u); continue; }
        if (!/\{\d+\}/.test(u) && figures(p, s)) continue;
        report.conflicts.push({ t: u, where: e.where[0], why: 'a text written out with a place for a value reads a text that is not its own', by: p, want: s, got: full.cut(s, 'en') });
        break;
      }
    }
  }
  for (const [p, list] of hand.reads) for (const u of list) if (!readsUsed.has(p + '\n' + u)) report.stale.push('reads: ' + p + ' no longer reads ' + u);

  report.counts = {
    texts: texts.size, withSlash: [...texts.keys()].filter((t) => t.includes(SEP)).length,
    static: statics.size, dynamic: dynamics.size, whole: data.W.length, general: data.G.length, said: data.X.length + data.Y.length,
    irregular: report.irregular.length, left: report.left.length, lost: report.lost.length, conflicts: report.conflicts.length,
    extra: report.extra.length, nested: report.nested.length, stale: report.stale.length, unjudged: report.unjudged.length, reach: data.reach,
  };
  return { data, report, texts, statics, dynamics, meantOf };
}

export function dataText(data) { return JSON.stringify(data); }
export function fileWith(src, data) {
  const a = src.indexOf(BEGIN), b = src.indexOf(END);
  if (a < 0 || b < a) throw new Error('public/mod/lang.js has lost its table marks');
  return src.slice(0, a + BEGIN.length) + dataText(data) + src.slice(b);
}
export function tableIn(src) { const a = src.indexOf(BEGIN), b = src.indexOf(END); return src.slice(a + BEGIN.length, b); }

/** The cutter's code with its comments taken out and no blank lines left: what an officer's phone carries. Nothing else of it is changed. */
export function compact(src) {
  const cuts = [];
  acorn.parse(src, { ecmaVersion: 'latest', onComment: (block, text, from, to) => cuts.push([from, to, /\n/.test(src.slice(from, to))]) });
  let out = '', pos = 0;
  for (const [from, to, broke] of cuts) { out += src.slice(pos, from) + (broke ? '\n' : ' '); pos = to; }
  out += src.slice(pos);
  return out.split('\n').map((l) => l.replace(/[ \t]+$/, '')).filter((l) => l.trim()).join('\n') + '\n';
}
/** The block that stands inside public/call.html: the cutter's code with the Calls table in it. A "</" of a text is written "<\/" so that no text ends the script. */
export function callsBlock(cutterSrc, data) {
  const table = dataText(data).replace(/<\//g, '<\\/'), code = compact(fileWith(cutterSrc, {}));
  const at = code.indexOf('var DATA = ');
  if (at < 0) throw new Error('public/mod/lang.js: the table is no longer "var DATA = ..."');
  const to = code.indexOf('{}', at);
  const block = code.slice(0, to) + table + code.slice(to + 2);
  if (/<\/script/i.test(block) || block.includes(CALLS_END)) throw new Error('the cutter or a text of it would end the script of public/call.html early');
  return '\n' + block;
}
export function blockIn(page) {
  const a = page.indexOf(CALLS_BEGIN), b = page.indexOf(CALLS_END);
  if (a < 0 || b < a) throw new Error('public/call.html has lost the marks of the cutter\'s block');
  return page.slice(a + CALLS_BEGIN.length, b);
}
export function pageWith(page, block) { const a = page.indexOf(CALLS_BEGIN), b = page.indexOf(CALLS_END); blockIn(page); return page.slice(0, a + CALLS_BEGIN.length) + block + page.slice(b); }

/* The page's own texts are read WITHOUT the block this tool writes into it (it would be reading its own last answer: the table's own words). */
export function buildCalls(root = ROOT, opts = {}) {
  return build(root, { files: callsSources(root), skip: callsSkip, also: CALLS_ALSO, calls: true, ...opts });
}
/* Both targets, and what is stale in BOTH: a judgement by hand is for whichever screen writes the text. */
export function buildAll(root = ROOT, opts = {}) {
  const portal = build(root, opts), calls = buildCalls(root, opts);
  const inCalls = new Set(calls.report.stale);
  return { portal, calls, stale: portal.report.stale.filter((x) => inCalls.has(x)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), check = args.includes('--check'), oi = args.indexOf('--out'), out = oi >= 0 ? args[oi + 1] : null;
  const { portal, calls, stale } = buildAll(ROOT);
  const src = fs.readFileSync(TARGET, 'utf8'), page = fs.readFileSync(CALLS_TARGET, 'utf8');
  const lists = (report, dir) => {
    fs.mkdirSync(dir, { recursive: true });
    const line = (o, keys) => keys.map((k) => String(o[k] ?? '')).join('\t');
    fs.writeFileSync(path.join(dir, 'pairs.txt'), report.pairs.map((p) => line(p, ['where', 'kind', 'notes', 'head', 'first', 'second', 'tail'])).join('\n') + '\n');
    for (const k of ['irregular', 'left', 'lost', 'conflicts', 'whole', 'nested', 'extra', 'unjudged', 'partial', 'stale']) fs.writeFileSync(path.join(dir, k + '.json'), JSON.stringify(report[k], null, 1) + '\n');
  };
  if (out) { lists(portal.report, out); lists(calls.report, path.join(out, 'calls')); }
  console.log('portal ' + JSON.stringify(portal.report.counts));
  console.log('calls  ' + JSON.stringify(calls.report.counts));
  const fail = (say) => { console.error(say); process.exitCode = 1; };
  if (stale.length) fail('by hand, but no screen writes it any more:\n  ' + stale.join('\n  '));
  for (const [name, { report }] of [['portal', portal], ['HOPE Calls', calls]]) {
    if (report.conflicts.length) fail(name + ': ' + report.conflicts.length + ' text(s) the cutter would read another way than meant (see conflicts.json with --out)');
    if (report.unjudged.length) fail(name + ': ' + report.unjudged.length + ' text(s) hold two languages with no slash between them and nobody has judged them: write each in data/by-hand.json, under "cut" (marked) or under "leave" (see unjudged.json with --out)');
    const open = report.left.length + report.lost.length + report.irregular.length, own = report.extra.filter((x) => !x.oneLang).length;
    if (open) fail(name + ': ' + open + ' text(s) with a slash that no rule can read (left.json, lost.json, irregular.json with --out): judge each in data/by-hand.json, under "cut", "say" or "leave"');
    if (own) fail(name + ': ' + own + ' text(s) the cutter would cut although nothing says they hold a pair (extra.json with --out): judge each in data/by-hand.json');
  }
  if (check) {
    if (tableIn(src) !== dataText(portal.data)) fail('public/mod/lang.js: the table is not the one the sources give. Run: node tools/language-cut/build.mjs');
    if (blockIn(page) !== callsBlock(src, calls.data)) fail('public/call.html: the cutter\'s block is not the one the sources give. Run: node tools/language-cut/build.mjs');
  } else if (!process.exitCode || args.includes('--force')) {
    fs.writeFileSync(TARGET, fileWith(src, portal.data));
    console.log('written: public/mod/lang.js (' + dataText(portal.data).length + ' characters of table)');
    const block = callsBlock(src, calls.data);
    fs.writeFileSync(CALLS_TARGET, pageWith(page, block));
    console.log('written: public/call.html (' + block.length + ' characters of cutter and table)');
  }
}
