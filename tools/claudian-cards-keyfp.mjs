/* KEYS THAT TOUCH QUESTIONS WRITTEN FOR OTHER CARDS (handbook Part 196; a tool, not a test).

   A key is a trigger (CHAT.md section 7): a plain word that another card's questions also use brings this card into their answers, and an older card can lose its place to it.
   tools/claudian-cards-compare.mjs shows what a change did to every question; THIS one is the question to ask BEFORE it: for each key of the cards you name, which questions of the
   fixtures (the independent suite, every card's own twelve, the ready answers' questions, the ones nothing covers and the ones that are not about HOPE) that were NOT written for its
   card does it touch? A key that touches several is a loose one: make it a phrase (two or three words that stand next to each other), or take it off. Sharing between the SIBLINGS of one
   screen is what the weights are for (a key two cards share weighs 0.85, three 0.77: it cannot send either alone, only with a second hit), so read the samples before deciding.

     node tools/claudian-cards-keyfp.mjs [--baseline <an older api/_lib/claudian-cards-data.js>] [--min N]

   With --baseline only the cards that file does not hold are examined (the new ones); without it every card. N is how many foreign questions a key must touch to be printed (2). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const K = await import('../api/_lib/claudian-cards.js');
const arg = n => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const basePath = arg('--baseline'), min = Number(arg('--min') || 2);
const oldIds = basePath ? new Set((await import(pathToFileURL(path.resolve(basePath)).href)).CARDS.map(c => c.id)) : new Set();
const FX = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/claudian-cards-questions.json'), 'utf8'));
const FAQ = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/claudian-faq-questions.json'), 'utf8'));
const Q = [];   // { q, origin }: origin is the card a question was written for, or null
for (const s of FX.suite) Q.push({ q: s.q, origin: s.best || null });
for (const [id, qs] of Object.entries(FX.own)) for (const q of qs) Q.push({ q, origin: id });
const addAll = v => { if (typeof v === 'string') Q.push({ q: v, origin: null }); else if (Array.isArray(v)) v.forEach(addAll); else if (v && typeof v === 'object') Object.values(v).forEach(addAll); };
addAll(FAQ.entries); addAll(FAQ.uncovered); addAll(FAQ.offtopic);
const tokens = Q.map(x => ({ ...x, t: K.wordsOf(x.q) }));
const rows = [];
for (const c of K.CARDS) {
  if (oldIds.has(c.id)) continue;
  for (const k of c.keys) {
    const off = tokens.filter(x => x.origin !== c.id && K.keyHit(x.t, k, true));
    if (off.length >= min) rows.push({ card: c.id, key: k, off: off.length, sample: off.slice(0, 3).map(x => x.q.slice(0, 70) + (x.origin ? ' {' + x.origin + '}' : '')) });
  }
}
rows.sort((a, b) => b.off - a.off).forEach(r => console.log(String(r.off).padStart(3), r.card.padEnd(28), r.key.padEnd(24), JSON.stringify(r.sample)));
console.log('questions:', Q.length, '| keys touching at least', min, 'foreign questions:', rows.length);
