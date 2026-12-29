// The texts a person is shown, read from the sources the way the page will show them.
//
// A RUN is one stretch of text as a person reads it: a string, or the text between two blocks of markup with what is bold, a
// span or a link read through. A value the code puts into a text is a place, written {1}, {2}: the same expression is the same
// number. Where the code chooses between two pieces of text ("x ? 'Idhinisha' : 'Kataa'"), a run is written once for each
// choice, and two choices made on the same test are made together.
import fs from 'node:fs';
import path from 'node:path';
import * as acorn from 'acorn';
import { tokenize, INLINE, decodeEntities, withoutCutter } from '../language-audit/html.mjs';

export const MARK = '\u0003';        // where an inline tag stood inside a run
const HOLE_A = '\u0001', HOLE_B = '\u0002';
const MAX_CHOICES = 4;               // 16 writings of one text at most

function parseJs(src) {
  const opts = { ecmaVersion: 'latest', locations: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, allowHashBang: true };
  try { return acorn.parse(src, { ...opts, sourceType: 'script' }); } catch (e1) {
    try { return acorn.parse(src, { ...opts, sourceType: 'module' }); } catch (e2) { e1.message = 'parse failed: ' + e1.message; throw e1; }
  }
}
const isStr = (n) => n && n.type === 'Literal' && typeof n.value === 'string';
const isTpl = (n) => n && n.type === 'TemplateLiteral';
const isPlus = (n) => n && n.type === 'BinaryExpression' && n.operator === '+';
function leaves(n, out) { if (isPlus(n)) { leaves(n.left, out); leaves(n.right, out); } else out.push(n); return out; }
const hasStringLeaf = (n) => leaves(n, []).some((l) => isStr(l) || isTpl(l));
/** Is this expression text the code wrote (and not a value)? */
function texty(n) {
  if (!n) return false;
  if (isStr(n) || isTpl(n)) return true;
  if (isPlus(n)) return hasStringLeaf(n);
  if (n.type === 'ConditionalExpression') return texty(n.consequent) || texty(n.alternate);
  return false;
}

/** Every root of a script: [{ line, fn, writings: [text with places] , holes: [source of each place] }]. */
export function rootsOf(code, lineOffset = 0) {
  const ast = parseJs(code);
  const out = [];
  const used = new Set();            // the pieces of text a larger text already holds
  const src = (n) => code.slice(n.start, n.end).replace(/\s+/g, ' ');

  function render(root) {
    const holes = [];
    const hole = (n) => { const s = src(n); let i = holes.indexOf(s); if (i < 0) { holes.push(s); i = holes.length - 1; } return HOLE_A + i + HOLE_B; };
    // the choices of this text, by their test
    const tests = [];
    (function find(n) {
      if (isPlus(n)) { for (const l of leaves(n, [])) find(l); return; }
      if (isTpl(n)) { for (const e of n.expressions) find(e); return; }
      if (n.type === 'ConditionalExpression' && texty(n)) {
        const k = src(n.test); if (!tests.includes(k)) tests.push(k);
        find(n.consequent); find(n.alternate);
      }
    })(root);
    // more choices than can be written out: keep those that hold a slash, then the first ones
    let chosen = tests;
    if (tests.length > MAX_CHOICES) {
      const withSlash = new Set();
      (function mark(n, under) {
        if (isPlus(n)) { for (const l of leaves(n, [])) mark(l, under); return; }
        if (isTpl(n)) { for (const q of n.quasis) if (/\//.test(q.value.cooked || '')) under.forEach((k) => withSlash.add(k)); for (const e of n.expressions) mark(e, under); return; }
        if (isStr(n)) { if (/\//.test(n.value)) under.forEach((k) => withSlash.add(k)); return; }
        if (n.type === 'ConditionalExpression' && texty(n)) { const u = under.concat([src(n.test)]); mark(n.consequent, u); mark(n.alternate, u); }
      })(root, []);
      chosen = tests.filter((k) => withSlash.has(k)).slice(0, MAX_CHOICES);
    }
    const writings = [];
    const total = 1 << chosen.length;
    for (let mask = 0; mask < total; mask++) {
      const pick = (k) => { const i = chosen.indexOf(k); return i < 0 ? null : !!(mask & (1 << i)); };
      const text = (function draw(n) {
        if (isStr(n)) { used.add(n); return n.value; }
        if (isTpl(n)) {
          used.add(n);
          let s = '';
          for (let i = 0; i < n.quasis.length; i++) { s += n.quasis[i].value.cooked ?? n.quasis[i].value.raw; if (i < n.expressions.length) s += draw(n.expressions[i]); }
          return s;
        }
        if (isPlus(n)) { if (!hasStringLeaf(n)) return hole(n); used.add(n); return leaves(n, []).map(draw).join(''); }
        if (n.type === 'ConditionalExpression' && texty(n)) {
          const p = pick(src(n.test));
          if (p === null) return hole(n);
          used.add(n);
          const b = p ? n.consequent : n.alternate;
          return texty(b) ? draw(b) : hole(b);
        }
        return hole(n);
      })(root);
      if (!writings.includes(text)) writings.push(text);
    }
    return { writings, holes };
  }

  const fnStack = [];
  (function walk(node, parent) {
    if (!node || typeof node.type !== 'string') return;
    let pushed = false;
    if (/Function/.test(node.type)) {
      let name = node.id && node.id.name;
      if (!name && parent) {
        if (parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') name = parent.id.name;
        else if (parent.type === 'Property') name = parent.key.name || String(parent.key.value);
      }
      fnStack.push(name || ''); pushed = true;
    }
    const inChain = parent && isPlus(parent) && hasStringLeaf(parent);
    const isRoot = (isStr(node) || isTpl(node) || (isPlus(node) && hasStringLeaf(node))) && !inChain && !used.has(node);
    if (isRoot) {
      const skip = (parent && parent.type === 'Property' && parent.key === node && !parent.computed)
        || (parent && parent.type === 'ExpressionStatement' && parent.directive)
        || (parent && /^(Import|ExportAll|ExportNamed)Declaration$/.test(parent.type) && parent.source === node)
        || (parent && parent.type === 'MemberExpression' && parent.computed && parent.property === node)
        || (parent && parent.type === 'MethodDefinition');
      if (!skip) {
        const { writings, holes } = render(node);
        let callee = '';
        if (parent && parent.type === 'CallExpression' && parent.arguments.includes(node)) callee = src(parent.callee).slice(0, 40);
        out.push({ line: node.loc.start.line + lineOffset, fn: fnStack.filter(Boolean).slice(-1)[0] || '', callee, writings, holes });
      }
    }
    for (const k of Object.keys(node)) {
      if (k === 'type' || k === 'loc' || k === 'start' || k === 'end') continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach((c) => walk(c, node));
      else if (v && typeof v.type === 'string') walk(v, node);
    }
    if (pushed) fnStack.pop();
  })(ast, null);
  return out;
}

const SHOWN_ATTR = new Set(['title', 'placeholder', 'alt', 'aria-label']);
const looksHtml = (s) => /<\/?[A-Za-z][^>]*>/.test(s) || /<[A-Za-z][A-Za-z0-9-]*[\s>]/.test(s);

/** The runs of a piece of markup: text joined across inline tags (a MARK where one stood), a block tag ends a run; and the
    attributes a person is shown. The same joining as the page's own (runsIn in public/mod/lang.js): a test holds the two. */
export function htmlRuns(markup, add) {
  let cur = null, gap = false;
  const end = () => { if (cur !== null) add('text', decodeEntities(cur)); cur = null; gap = false; };
  for (const t of tokenize(markup)) {
    if (t.type === 'text') {
      if (cur === null) { cur = t.v; gap = false; continue; }
      if (!gap) { cur += t.v; continue; }
      if (/[A-Za-z0-9\u0002)]$/.test(cur) && /^[A-Za-z0-9\u0001(]/.test(t.v)) { end(); cur = t.v; } else cur += MARK + t.v;
      gap = false;
    } else if (t.type === 'tag' || t.type === 'partialtag') {
      if (t.type === 'partialtag' || !INLINE.has(t.name)) end(); else gap = true;
      if (!t.close) for (const a of t.attrs || []) {
        if (a.value == null) continue;
        const btn = a.name === 'value' && t.name === 'input' && (t.attrs || []).some((x) => x.name === 'type' && /^(button|submit|reset)$/i.test(x.value || ''));
        const group = a.name === 'label' && (t.name === 'optgroup' || t.name === 'option');      // the heading of a group in a list is shown too
        if (SHOWN_ATTR.has(a.name) || btn || group) add('attr:' + a.name, decodeEntities(a.value));
      }
    } else if (t.type === 'comment') { /* read through */ } else end();
  }
  end();
}

/** One file -> its runs: [{ file, line, kind, text (places as \u0001n\u0002, MARK where an inline tag stood), holes, fn, callee, fixed }]. */
export function runsOfFile(root, file) {
  const rel = path.relative(root, file), code = withoutCutter(fs.readFileSync(file, 'utf8')), out = [];
  const roots = [];
  const js = (text, off) => { for (const r of rootsOf(text, off)) roots.push(r); };
  if (/\.html$/.test(file)) {
    const lineOf = (pos) => code.slice(0, pos).split('\n').length;
    for (const t of tokenize(code)) {
      if (t.type === 'script') { if (t.v.trim() && !(t.attrs || []).some((a) => a.name === 'type' && a.value && !/javascript|module/i.test(a.value))) js(t.v, lineOf(t.pos) - 1); }
      else if (t.type === 'tag' && !t.close) for (const a of t.attrs || []) {
        if (a.value != null && /^on[a-z]+$/.test(a.name)) { try { js('function __h(){' + a.value + '\n}', lineOf(a.pos) - 1); } catch (e) { /* not code */ } }
      }
    }
    // the page's own markup, its scripts blanked (the lines kept)
    const body = code.replace(/<script\b[\s\S]*?<\/script>/gi, (m) => m.replace(/[^\n]/g, ' ')).replace(/<style\b[\s\S]*?<\/style>/gi, (m) => m.replace(/[^\n]/g, ' '));
    htmlRuns(body, (kind, text) => out.push({ file: rel, line: 0, kind, text, holes: [], fixed: true }));
  } else js(code, 0);
  for (const r of roots) {
    for (const text of r.writings) {
      const base = { file: rel, line: r.line, holes: r.holes, fn: r.fn, callee: r.callee };
      if (looksHtml(text)) htmlRuns(text, (kind, t) => out.push({ ...base, kind, text: t }));
      else if (/^\s*[\w:-]+="/.test(text) || /\s(title|placeholder|aria-label|alt)="/.test(text)) htmlRuns('<x ' + text + '>', (kind, t) => { if (kind !== 'text') out.push({ ...base, kind, text: t }); });
      else {
        out.push({ ...base, kind: 'plain', text });
        // a question in several paragraphs (a blank line between them) is also read paragraph by paragraph, as the cutter does
        if (/\n[ \t]*\n/.test(text)) for (const para of text.split(/\n[ \t]*\n/)) if (para.trim()) out.push({ ...base, kind: 'para', text: para, of: text });
        // a plain piece of text that ends up inside markup is read by the browser with its entities turned into characters
        if (/&(?:[a-z]+|#\d+|#x[0-9a-f]+);/i.test(text)) out.push({ ...base, kind: 'plain', text: decodeEntities(text) });
      }
    }
  }
  return out;
}

/** The sources the portal draws from: its page, its modules and the server that writes its messages. */
export function sourceFiles(root) {
  const out = [path.join(root, 'public/app.html')];
  const walk = (d, f) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, f); else if (f(p)) out.push(p); } };
  walk(path.join(root, 'public/mod'), (f) => /\.js$/.test(f) && !/hopeai-report\.js$|[\\/]lang\.js$/.test(f));
  out.push(path.join(root, 'public/brand.js'));
  out.push(path.join(root, 'public/upload.html'));
  out.push(path.join(root, 'public/home.html'));       // its menu loads the portal's cutter (Part 347)
  walk(path.join(root, 'api'), (f) => /\.js$/.test(f) && !/annual-holders-data\.js$|claudian-knowledge\.js$|claudian-cards-data\.js$|claudian-data\.js$|claudian-people\.js$|claudian-faq-keys\.js$|api[\\/]ingest\.js$/.test(f));
  out.push(path.join(root, 'server.js'));
  return out;
}

/** A run as it is compared and shown: places as {1}, {2} (the same expression the same number), blanks made one; and where
    the inline tags stood in it. */
export function shown(text) {
  const order = new Map();
  let s = text.replace(/\u0001(\d+)\u0002/g, (m, i) => { if (!order.has(i)) order.set(i, order.size + 1); return '{' + order.get(i) + '}'; });
  const marks = [];
  let out = '', pend = false;
  for (const ch of s) {
    if (ch === MARK) { marks.push(out.length + (pend ? 1 : 0)); continue; }
    if (/\s/.test(ch) || ch === '\u00a0') { if (out.length) pend = true; continue; }
    if (pend) { out += ' '; pend = false; }
    out += ch;
  }
  return { t: out, marks: marks.map((m) => Math.min(m, out.length)) };
}
