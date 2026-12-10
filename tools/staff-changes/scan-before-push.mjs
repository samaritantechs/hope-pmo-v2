#!/usr/bin/env node
/* IS ANY NAME OR NUMBER OF A BATCH IN WHAT IS ABOUT TO BE PUSHED? (docs/HANDOFF.md Part 208, section 7.)

   The repository is public and no staff name is committed (CHAT.md section 2). On 9 Dec 2026 one NIDA number and one kin's phone
   number of that day's forms were copied into a check's made-up rows, to give them the shapes of the day, and were pushed in two
   work-in-progress commits before anything looked. This is the look. IT IS RUN BEFORE THE FIRST PUSH of anything built while a
   batch of real people is on the table, and again before the pull request.

       node tools/staff-changes/scan-before-push.mjs <rows.json> [<base>]        (base: origin/main)

   It reads the batch (which is never in the repository): every word of four letters or more of every name; every account, phone,
   NIDA, TIN and NSSF; every word of five letters or more of a kin's name and of a residence; every kin's number; and every number
   once more with its separators taken out. It reads what differs from the base in the working tree, committed or not, and every
   file git does not track yet, and says how many words it looked for and which it found. Exit 1 on a find.

   IT PRINTS WHAT IT FINDS, so its output stays on this machine. A word that is a role or a place and not a person (MANAGER, MARA)
   is passed over; give more of them with --allow=WORD,WORD when a batch needs it, and read each one before allowing it. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const GENERIC = ['TEAM', 'FIELD', 'OFFICER', 'MANAGER', 'DRIVER', 'RECOVERY', 'BIKE', 'ZONE', 'BRANCH', 'CENTER', 'CENTRE', 'MAMA', 'BABA', 'MZAZI', 'MDHAMINI',
  'KARIBU', 'NDUGU', 'DADA', 'KAKA', 'MKOA', 'WILAYA', 'KATA', 'MTAA', 'KIJIJI', 'PERSON', 'LISTS', 'GMOS'];

/* Every word and number of a batch worth looking for, in capitals. */
export function wordsOf(spec) {
  const out = new Set();
  const words = (v, min) => { for (const w of String(v || '').match(/[A-Za-z']+/g) || []) if (w.length >= min) out.add(w.toUpperCase()); };
  const number = v => {
    const s = String(v || '').trim().toUpperCase();
    if (!s) return;
    out.add(s);
    const bare = s.replace(/[^0-9]/g, '');
    if (bare.length >= 6) out.add(bare);
  };
  for (const r of spec.ask || []) {
    words(r.name, 4);
    for (const k of ['account', 'phone', 'nida', 'tin', 'nssf']) number(r[k]);
  }
  for (const d of spec.more || []) {
    for (const k of ['kin1', 'kin2', 'residence']) words(d[k], 5);
    for (const k of ['kin1_phone', 'kin2_phone', 'phone2']) number(d[k]);
  }
  return out;
}

/* Which of them stand in a text: a word as a whole word, a number also when the text writes it with other separators. */
export function hitsIn(words, text, allow = []) {
  const skip = new Set([...GENERIC, ...allow].map(w => String(w).toUpperCase()));
  const U = String(text).toUpperCase();
  const joined = U.replace(/(?<=[0-9])[ .\-\/_](?=[0-9])/g, '');      // 1990-0101 11111.00001/21 reads as one run of digits
  const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [...words].filter(w => w && !skip.has(w) && (
    new RegExp('(?<![A-Z0-9])' + esc(w) + '(?![A-Z0-9])').test(U) || (/^[0-9]{9,}$/.test(w) && joined.includes(w)))).sort();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), allow = (args.find(a => a.startsWith('--allow=')) || '--allow=').slice(8).split(',').filter(Boolean);
  const rest = args.filter(a => !a.startsWith('--'));
  if (rest.length < 1 || rest.length > 2) { console.error('usage: node tools/staff-changes/scan-before-push.mjs <rows.json> [<base>] [--allow=WORD,WORD]'); process.exit(2); }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const base = rest[1] || 'origin/main';
  const git = a => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const spec = JSON.parse(fs.readFileSync(rest[0], 'utf8'));
  const added = git(['diff', '-U0', base]).split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++')).map(l => l.slice(1));
  const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);
  for (const f of untracked) { try { added.push(...fs.readFileSync(path.join(root, f), 'utf8').split('\n')); } catch { /* a file that cannot be read as text holds no name to find */ } }
  const words = wordsOf(spec), hits = hitsIn(words, added.join('\n'), allow);
  console.log(words.size + ' name words and numbers of the batch looked for in ' + added.length + ' lines that differ from ' + base
    + (untracked.length ? ' (' + untracked.length + ' untracked file(s) read whole)' : '') + ': ' + (hits.length ? 'FOUND ' + JSON.stringify(hits) : 'NONE FOUND'));
  process.exit(hits.length ? 1 : 0);
}
