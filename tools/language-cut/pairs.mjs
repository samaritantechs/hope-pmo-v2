// Which stretch of a text is Swahili and which is English, and exactly where each begins and ends.
//
// The audit's own splitter (tools/language-audit/vocab.mjs) decides which parts of a text pair with which, so the cutter and the
// vocabulary workbook agree. This file adds what a cutter needs and a workbook does not: the EXACT edges (a sign, a bracket or a
// value both halves share stands outside the pair), a second look at labels in capital letters (the audit reads "JUMLA / TOTAL"
// as a list), a third look at a label quoted inside a sentence, and the texts written out by hand (data/by-hand.json).
import { segment } from '../language-audit/vocab.mjs';
import { SW_FN, EN_FN } from '../language-audit/lang.mjs';

export const SEP = ' / ';
const HOLE = /\{\d+\}/g, HOLE1 = /\{\d+\}/;
const hasHole = (s) => /\{\d+\}/.test(s);
const AL = 'A-Za-z0-9\\u00C0-\\u024F';
export const hasLetter = (s) => /[A-Za-z\u00C0-\u024F]/.test(s.replace(HOLE, ''));
const OPEN = { ')': '(', ']': '[' };
/* A half that ends with a bracket opened before it began (a full stop or a comma may follow the bracket): how many characters
   that bracket and what follows it take, or 0. */
function closesOutside(s) { const m = s.match(/([)\]])[.,;:!?]*$/); if (!m) return 0; let d = 0; for (const ch of s) { if (ch === OPEN[m[1]]) d++; else if (ch === m[1]) d--; } return d < 0 ? m[0].length : 0; }

/* Where the last bracket that is opened in s and never closed stands, or -1. */
function openOutside(s) { const st = []; for (let i = 0; i < s.length; i++) { if (s[i] === '(' || s[i] === '[') st.push(i); else if (s[i] === ')' || s[i] === ']') st.pop(); } return st.length ? st[st.length - 1] : -1; }
/* A word of a half: above 0 it reads Swahili, below 0 English, 0 when it is neither (a figure, a sign, a name of the system). */
function tokenScore(L, w) {
  const b = w.toLowerCase().replace(/^[^a-z\u00C0-\u024F]+|[^a-z\u00C0-\u024F]+$/g, '');
  if (!b || /\d/.test(w) || /^\{\d+\}/.test(w)) return 0;
  return SW_FN.has(b) ? 2.5 : EN_FN.has(b) ? -2.5 : L.wScore(b);
}
const LINKS = new Set(['ya', 'wa', 'la', 'za', 'cha', 'vya', 'mwa', 'na']);   // "Expected ya leo", "Calls na Dials": the word before it belongs to the phrase

const EDGE = '[\\s·—|:;,\\-–]*';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');

/** Where the pairs the splitter gave stand in the text: [{ a, b, c, d, enFirst }], first half t[a,b), second half t[c,d). */
export function locate(t, rows) {
  const out = [], lost = []; let from = 0;
  for (const r of rows) {
    if (r.type !== 'pair') continue;
    const first = r.order === 'en-sw' ? r.en : r.sw, second = r.order === 'en-sw' ? r.sw : r.en;
    if (r.flag === 'two languages in one text (no slash)') {
      const a = t.indexOf(first, from), c = a < 0 ? -1 : t.indexOf(second, a + first.length);
      if (a < 0 || c < 0) { lost.push({ r, why: 'no slash, and not found as written' }); continue; }
      out.push({ a, b: a + first.length, c, d: c + second.length, enFirst: r.order === 'en-sw', noSlash: true });
      from = c + second.length;
      continue;
    }
    const re = new RegExp(esc(first) + '(' + EDGE + ' \\/ ' + EDGE + ')' + esc(second), 'g');
    re.lastIndex = from; let m = re.exec(t);
    if (!m) { re.lastIndex = 0; m = re.exec(t); if (m && out.some((p) => m.index < p.d && m.index + m[0].length > p.a)) m = null; }
    if (!m) { lost.push({ r, why: 'not found as written' }); continue; }
    const a = m.index, b = a + first.length, c = b + m[1].length, d = c + second.length;
    if (m[1] !== SEP) { lost.push({ r, why: 'more than a slash between the halves' }); continue; }
    out.push({ a, b, c, d, enFirst: r.order === 'en-sw' });
    from = d;
  }
  return { pairs: out, lost };
}

/** The second look at a text the audit calls a list: two parts in two different languages are a pair after all. */
export function secondLook(t, L) {
  const parts = t.split(SEP);
  if (parts.length !== 2) return null;
  const [A, B] = parts;
  if (!hasLetter(A) || !hasLetter(B)) return null;
  const a = L.cls(A), b = L.cls(B);
  if (a.lang === 'sw' && b.lang === 'en') return { order: 'sw-en' };
  if (a.lang === 'en' && b.lang === 'sw') return { order: 'en-sw' };
  if (a.lang === 'sw' && b.lang === 'neutral' && a.s - b.s >= 1.5) return { order: 'sw-en', weak: true };
  if (a.lang === 'neutral' && b.lang === 'en' && a.s - b.s >= 1.5) return { order: 'sw-en', weak: true };
  return null;
}

const JOINT_AFTER = '[\\s:·,;+=→(\\[–—-]*';                 // what may stand between a leading value and the words it introduces
const JOINT_BEFORE = '[\\s:(\\[·,;+=→–—\\-≤≥<>~±×÷@#"“‘\']*';
const UNIT = '(?:(?:TZS|REF|DC|km|MB)\\s*)?';                  // a unit that goes with the value, not with the words     // ... and between the words and a value that follows them
const AFTER_VALUE = '(?:\\s?(?:EAT|UTC|MB|KB|GB|ms|km))?';       // the unit a value is followed by
const holesOf = (s) => (s.match(HOLE) || []);
const PIECE = / · /, PIECE_KEEP = /( · )/;
const wordsOf = (s) => (s.replace(HOLE, ' ').match(/[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'’-]*/g) || []).length;
const SENTENCE_END = /[.!?]["”’')\]]?$/;
/* English says in about 1.4 words what Swahili says in one: which of two English stretches is the likelier twin of a Swahili one. */
const nearer = (sw, a, b) => Math.abs(wordsOf(a) - 1.4 * wordsOf(sw)) <= Math.abs(wordsOf(b) - 1.4 * wordsOf(sw));

/** The exact edges of a pair: what both halves share stands outside it. Changes p in place and says what it moved.
    A value (a place, {1}) belongs to a half only when the other half holds it too, or holds one in the same position
    ("{1} wateja / {2} customers"); a value that only leads the first half, or only ends the second, is the text's own
    ("{1} · Imefunguliwa / Opened", "Wiki / Week TZS {1}"). A first half that ends a sentence is a sentence, and so is its twin:
    nothing is taken off the end of the second half then. */
export function refine(t, p, L) {
  const notes = [];
  for (let round = 0; round < 8; round++) {
    const first = t.slice(p.a, p.b), second = t.slice(p.c, p.d); let m;
    const h1 = holesOf(first), h2 = holesOf(second), sentence = SENTENCE_END.test(first);
    // pieces joined by " · ": a half with more of them than the other carries pieces that are its language's alone
    // ("halisi {1} · salio {2} · simu {3} imearifiwa / phone(s) buzzed": only the last piece is said twice)
    const n1 = first.split(PIECE).length, n2 = second.split(PIECE).length;
    if (n1 > n2) { const parts = first.split(PIECE_KEEP); const cutAt = parts.slice(0, (n1 - n2) * 2).join('').length; if (hasLetter(first.slice(cutAt))) { p.a += cutAt; notes.push('lead-pieces'); continue; } }
    if (n2 > n1) { const parts = second.split(PIECE_KEEP); const keep = parts.slice(0, n1 * 2 - 1).join('').length; if (hasLetter(second.slice(0, keep))) { p.d = p.c + keep; notes.push('tail-pieces'); continue; } }
    // a sign or a bracket before the first half that the second does not repeat
    m = first.match(new RegExp('^[^' + AL + '{"\'\\u201C\\u2018]+'));
    if (m && hasLetter(first.slice(m[0].length)) && !second.startsWith(m[0].trim())) { p.a += m[0].length; notes.push('lead-sign'); continue; }
    // a value before the first half that the second does not hold, unless the second opens with a value of its own
    m = first.match(new RegExp('^(?:TZS\\s*)?(\\{\\d+\\})' + JOINT_AFTER));
    if (m && !h2.includes(m[1]) && hasLetter(first.slice(m[0].length))) {
      const lead2 = second.match(/^(?:TZS\s*)?(\{\d+\})/);
      if (!(lead2 && !h1.includes(lead2[1]))) { p.a += m[0].length; notes.push('lead-value'); continue; }
    }
    // a bracket after the second half that was opened before the first
    if (closesOutside(second) && !closesOutside(first)) {
      let n = closesOutside(second); const w = second.slice(0, -n).match(/\s+$/); if (w) n += w[0].length;
      if (hasLetter(second.slice(0, -n))) { p.d -= n; notes.push('close-bracket'); continue; }
    }
    // a bracket opened inside the second half and closed after it: what it holds is said once, for both
    // ("Awamu za wiki / Weekly installments (max {1})")
    {
      const at = openOutside(second);
      if (at > 0 && /[)\]]/.test(t.slice(p.d)) && hasLetter(second.slice(0, at))) { p.d = p.c + second.slice(0, at).trimEnd().length; notes.push('open-in-second'); continue; }
    }
    // the name of a file or of a setting after the second half alone ("inasubiri / waits for db/RUN-ME-088")
    m = second.match(/\s+(?:[\w.-]*\/[\w.\/-]+|[A-Z][A-Z0-9]*_[A-Z0-9_]+)$/);
    if (m && !first.includes(m[0].trim()) && hasLetter(second.slice(0, m.index))) { p.d -= m[0].length; notes.push('tail-token'); continue; }
    // a bracket that holds no word of a language (figures, a value, a name of the system) after the second half alone is said
    // once, for both: "Maswali kwa mtu kwa siku / Questions per person per day (1-200)", "... try again. ({1})"
    m = second.match(/\s*\(([^()]*)\)$/);
    if (m && /[\d{A-Z]/.test(m[1]) && !/[a-z\u00E0-\u024F]{2}/.test(m[1].replace(HOLE, '')) && !/[()]/.test(first) && !first.includes(m[1])
      && hasLetter(second.slice(0, m.index))) { p.d -= m[0].length; notes.push('tail-bracket'); continue; }
    // ... and the bracket itself: "ROLE (kama ... / as ...)" is a pair inside a bracket, "ROLE (" is not part of it
    if (/^\s*[)\]]/.test(t.slice(p.d))) {
      const at = openOutside(first);
      if (at >= 0 && hasLetter(first.slice(at + 1))) { p.a += at + 1 + (first.slice(at + 1).match(/^\s*/) || [''])[0].length; notes.push('open-bracket'); continue; }
    }
    // what a label is the label OF stands before both halves: "T. = leo / today", "Calls = namba ... / portfolio numbers ..."
    // (a label that is itself Swahili is part of the Swahili: "Wazi = ujumbe wa kawaida / Blank uses the built-in sentence")
    m = first.match(/^([^=]{1,40}?) = /);
    if (m && L && !second.includes('=') && !second.startsWith(m[1]) && hasLetter(first.slice(m[0].length))
      && !m[1].split(' ').some((w) => tokenScore(L, w) > 0.5)) { p.a += m[0].length; notes.push('lead-equals'); continue; }
    // a number, a unit or a name of the system before the first half that the second half does not say again
    m = first.match(/^(?:\d[\d,.\u2013%-]*|TZS|ms|MB|KB|GB|km|[A-Z][A-Z0-9]*_[A-Z0-9_]+|[\w.-]*\/[\w.\/-]+)\s+/);
    if (m && hasLetter(first.slice(m[0].length)) && !second.includes(m[0].trim().replace(/\.$/, '')) && !/^\d/.test(second)) { p.a += m[0].length; notes.push('lead-token'); continue; }
    // words before the Swahili that are not Swahili, where the English half begins in the middle of a sentence:
    // "Sales % leo / today, of the team's daily target", "HOPE Calls ilisawazisha / last synced"
    if (L && !p.enFirst && /^[a-z]/.test(second) && /^[^a-z]/.test(first)) {
      const ws = first.split(' '); let k = 0, n = 0;
      // a word that reads English, or one with no small letter in it (HOPE, TZS, %, "M.") that does not read Swahili: a Swahili
      // word the word list does not know ("Imeagizwa kufungwa / lock ordered") is never taken for a shared opening
      const sharedWord = (w) => { const sc = tokenScore(L, w); return sc < 0 || (sc <= 0.5 && !/[a-z]/.test(w)); };
      while (k < ws.length - 1 && sharedWord(ws[k])) { n += ws[k].length + 1; k++; }
      const rest = first.slice(n), w0 = (rest.match(/^[A-Za-z\u00C0-\u024F]+/) || [''])[0];
      const commas = (x) => (x.match(/,/g) || []).length, lower2 = ' ' + second.toLowerCase() + ' ';
      const saidAgain = ws.slice(0, k).some((w) => { const b = w.toLowerCase().replace(/[^a-z0-9]/g, ''); return b.length >= 2 && new RegExp('[^a-z0-9]' + b + '[^a-z0-9]').test(lower2); });
      if (k > 0 && /^[a-z]/.test(rest) && !LINKS.has(w0) && !saidAgain && !(commas(first) && commas(first) === commas(second))
        && rest.split(' ').some((w) => tokenScore(L, w) > 0.5)) { p.a += n; notes.push('lead-shared'); continue; }
    }
    // a value after the second half that the first does not hold, unless the first ends with a value of its own. After a
    // sentence, only a value that follows the second half's own full stop ("Imeshindikana. / Could not save. {1}")
    // (a value takes its unit with it: "hadi / until {1} EAT")
    m = second.match(new RegExp((sentence ? '(?<=[.!?:;])\\s*' : JOINT_BEFORE + UNIT) + '(\\{\\d+\\})' + AFTER_VALUE + '[\\s)\\].,:;%·+"”’\']*$'));
    if (m && !h1.includes(m[1]) && hasLetter(second.slice(0, m.index))) {
      const trail1 = first.match(new RegExp('(\\{\\d+\\})' + AFTER_VALUE + '[\\s)\\].,:;%·]*$'));
      if (!(trail1 && !h2.includes(trail1[1]))) { p.d -= m[0].length; notes.push('tail-value'); continue; }
    }
    if (!sentence) {
      if (!h1.length) {
        // a label and what it labels ("Jibu / Answer: ..."): the second half ends at its colon when the first has none, and what
        // follows is a value, or the label alone is the likelier twin of the first half
        const colon = second.indexOf(': ');
        // (English words after the colon are the English half's own: "Timu anazoshika / the teams this officer holds: their load")
        const after = colon > 0 ? second.slice(colon + 2) : '';
        if (colon > 0 && !first.includes(':') && hasLetter(second.slice(0, colon))
          && (HOLE1.test(after) || (nearer(first, second.slice(0, colon), second) && !(L && L.cls(after).lang === 'en')))) { p.d = p.c + colon; notes.push('tail-from-colon'); continue; }
        // the first half carries no value: the second ends where its first value begins, when that value is introduced by a sign
        // ("Timu / Teams: {1}", "wiki / week TZS {1}") or nothing but values and signs follows it ("ya / of {2}")
        if (h2.length) {
          const at = second.search(HOLE1), before = second.slice(0, at);
          const pre = before.replace(new RegExp(JOINT_BEFORE + UNIT + '$'), '');
          const introduced = pre.length < before.trimEnd().length, nothingAfter = !hasLetter(second.slice(at));
          if (hasLetter(pre) && pre.length < second.length && (introduced || nothingAfter)) { p.d = p.c + pre.length; notes.push('tail-from-value'); continue; }
        }
      }
      // a colon, a sign or the currency after the second half alone
      m = second.match(/\s*[:*→›»…]+$/);
      if (m && !/[:*→›»…]$/.test(first) && hasLetter(second.slice(0, m.index))) { p.d -= m[0].length; notes.push('tail-sign'); continue; }
      m = second.match(/\s+TZS$/);
      if (m && !/TZS$/.test(first) && hasLetter(second.slice(0, m.index))) { p.d -= m[0].length; notes.push('tail-currency'); continue; }
    }
    break;
  }
  p.notes = notes;
  return p;
}

/** 'static' (no value inside), 'dynamic' (values inside: `first` and `second` come back with a value both halves hold under
    ONE number) or 'irregular' (a value that nothing holds in place). */
export function kindOf(first, second) {
  const h1 = holesOf(first), h2 = holesOf(second);
  if (!h1.length && !h2.length) return { kind: 'static', first, second };
  if (!first.replace(HOLE, '').trim() || !second.replace(HOLE, '').trim()) return { kind: 'irregular', why: 'a half is nothing but values' };
  const u1 = h1.filter((h) => !h2.includes(h)), u2 = h2.filter((h) => !h1.includes(h));
  const lead = (first.match(/^\{\d+\}/) || [null])[0], trail = (second.match(/\{\d+\}$/) || [null])[0];
  const same = new Map(); let assume = false;
  // a value that opens the first half is found again only as the second half's own value in the same place
  if (lead && u1.includes(lead)) {
    const mate = u2.find((h) => !same.has(h));
    if (!mate) return { kind: 'irregular', why: 'a value opens the first half and the second half does not hold it' };
    same.set(mate, lead); assume = true;
  }
  if (trail && u2.includes(trail) && !same.has(trail)) {
    const mate = [...u1].reverse().find((h) => ![...same.values()].includes(h));
    if (!mate) return { kind: 'irregular', why: 'a value ends the second half and the first half does not hold it' };
    same.set(trail, mate); assume = true;
  }
  let b = second.replace(HOLE, (h) => same.get(h) || h);
  // one numbering for both halves, in the order the values come
  const order = new Map();
  const num = (s) => s.replace(HOLE, (h) => { if (!order.has(h)) order.set(h, '{' + (order.size + 1) + '}'); return order.get(h); });
  const a2 = num(first); b = num(b);
  return { kind: 'dynamic', assume, first: a2, second: b, same };
}

/** May a word stand right before the first half, or right after the second, in this writing of the text? */
export function looseOf(t, p) {
  const head = t.slice(0, p.a), tail = t.slice(p.d), second = t.slice(p.c, p.d);
  const L = new RegExp('[' + AL + '},\'’]\\s?$').test(head);
  const R = !/[.!?:;)]$/.test(second) && new RegExp('^(\\s?[' + AL + '{]|[\'’-][' + AL + '])').test(tail);
  return { L, R };
}

/** A text written out by hand: "Sales % [[leo]] / [[today]], of the team’s daily target" -> its plain text and its pairs.
    "[[<" opens a first half that is the ENGLISH one. Two halves with something other than " / " between them ("Futa? Delete?")
    are a pair with no slash: such a text is known whole, never by its halves. */
export function readMarked(marked) {
  const pairs = []; let t = '', i = 0, open = null, halves = [];
  while (i < marked.length) {
    if (marked.startsWith('[[', i)) { const en = marked[i + 2] === '<'; open = { at: t.length, en }; i += en ? 3 : 2; continue; }
    if (marked.startsWith(']]', i)) { if (!open) throw new Error('by hand: a ]] with no [[ in ' + marked); halves.push({ a: open.at, b: t.length, en: open.en }); open = null; i += 2; continue; }
    t += marked[i++];
  }
  if (open || halves.length % 2) throw new Error('by hand: the halves do not come in twos in ' + marked);
  for (let k = 0; k < halves.length; k += 2) {
    const x = halves[k], y = halves[k + 1];
    if (x.b <= x.a || y.b <= y.a || y.a < x.b) throw new Error('by hand: an empty half, or halves out of order, in ' + marked);
    const p = { a: x.a, b: x.b, c: y.a, d: y.b, enFirst: x.en, notes: ['by hand'] };
    if (t.slice(x.b, y.a) !== SEP) p.noSlash = true;
    pairs.push(p);
  }
  return { t, pairs };
}
/** The marked form of a text and its pairs (what readMarked reads back). */
export function markOf(t, pairs) {
  let m = '', pos = 0;
  for (const p of [...pairs].sort((x, y) => x.a - y.a)) { m += t.slice(pos, p.a) + '[[' + (p.enFirst ? '<' : '') + t.slice(p.a, p.b) + ']]' + t.slice(p.b, p.c) + '[[' + t.slice(p.c, p.d) + ']]'; pos = p.d; }
  return m + t.slice(pos);
}

/** analyse(t, L, hand) -> { pairs, lost, left, why } for one text as it is shown. A text with no slash is cut only when a person
    wrote it out by hand; what the splitter would make of it comes back as `proposed`, for that person to judge. */
export function analyse(t, L, hand) {
  if (hand && hand.cuts.has(t)) return { pairs: hand.cuts.get(t).map((p) => ({ ...p })), lost: [], byHand: true };
  if (hand && hand.leave.has(t)) return { pairs: [], lost: [], left: 'by hand: left as written' };
  let rows;
  try { rows = segment(t, L); } catch (e) { return { pairs: [], lost: [], left: 'the splitter could not read it' }; }
  let { pairs, lost } = locate(t, rows);
  if (!t.includes(SEP)) return { pairs: [], proposed: pairs.filter((p) => p.noSlash), lost: [], noSlash: true, rows };
  pairs = pairs.filter((p) => !p.noSlash);
  if (!pairs.length && !lost.length) {
    const s2 = secondLook(t, L);
    if (!s2) return { pairs: [], lost: [], left: rows.map((x) => x.type + (x.why ? ':' + x.why : '')).join(','), rows };
    const i = t.indexOf(SEP);
    pairs = [{ a: 0, b: i, c: i + 3, d: t.length, enFirst: s2.order === 'en-sw', second: true, weak: !!s2.weak }];
  }
  for (const p of pairs) refine(t, p, L);
  return { pairs, lost, rows };
}
