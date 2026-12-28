#!/usr/bin/env node
// "How comes this text is (not) cut?"  node tools/language-cut/probe.mjs "Timu / Teams: 4 ▾"
// Prints what the cutter in public/mod/lang.js makes of a text in each language, and, for a text as a source writes it (values
// as {1}, {2}), what the analysis reads in it.
import { loadCutter, readByHand, ROOT } from './build.mjs';
import { analyse, kindOf, looseOf } from './pairs.mjs';
import { scanAll } from '../language-audit/surfaces.mjs';
import { decideAll } from '../language-audit/vocab.mjs';

const LX = loadCutter();
const texts = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const deep = process.argv.includes('--analyse');
const L = deep ? decideAll(scanAll(ROOT), new Set()).L : null;
for (const t of texts) {
  console.log('TEXT  ' + t);
  console.log('  sw  ' + LX.cut(t, 'sw'));
  console.log('  en  ' + LX.cut(t, 'en'));
  if (!deep) continue;
  const res = analyse(t, L, readByHand());
  for (const p of res.pairs) {
    const first = t.slice(p.a, p.b), second = t.slice(p.c, p.d), k = kindOf(first, second), lo = looseOf(t, p);
    console.log('  pair [' + k.kind + (k.assume ? '~' : '') + (p.enFirst ? ' en-first' : '') + (lo.L ? ' looseL' : '') + (lo.R ? ' looseR' : '') + '] ' + JSON.stringify(first) + ' | ' + JSON.stringify(second) + '  (' + (p.notes || []).join(',') + ')');
  }
  if (!res.pairs.length) console.log('  no pair: ' + (res.left || ''));
  for (const l of res.lost || []) console.log('  lost: ' + l.why + ' ' + JSON.stringify(l.r.sw) + ' | ' + JSON.stringify(l.r.en));
}
