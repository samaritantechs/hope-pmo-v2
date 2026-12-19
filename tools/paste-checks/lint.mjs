/* A BLOCK THE OWNER PASTES REACHES THE SQL EDITOR AS TYPING (docs/HANDOFF.md Part 215).

     "I don't think you checked right . You can use sql if needed"   -- the owner, 13 Dec 2026

   Four blocks that ran clean on a PostgreSQL made from the real schema failed in the owner's SQL editor three times, each with
   `syntax error at or near ")"` at a line ONE PAST the block's own last line. The text was right. The editor (Monaco) had been handed it as TYPING, and an
   editor that is typed into closes a bracket by itself: `(` gets a `)` after the cursor. When the next thing typed is a line break, that `)` is pushed down
   and is no longer the next character, so the block's own `)` does not land on it, and one `)` too many is left under the last line. It was reproduced in a
   real Monaco, to the line number, for every block that had failed (tools/paste-checks/typed-paste.mjs is that harness, kept).

   This file is the part of that lesson `npm test` can hold without a browser: the SHAPE a block must have so that typing it leaves it as it is, in the
   three ways typing can arrive (the whole text in one burst, which is what the owner's results fit; line by line; character by character):

     * every line starts at the left edge (an editor that is typed into indents by itself);
     * every bracket closes on the line it opens on, so no line ever ends inside one;
     * every quote closes on the line it opens on;
     * a comment holds no bracket and no quote at all (they are closed for you there too, and nothing of the comment's own closes them);
     * no dollar quoting, no tab, plain ASCII, under 10,000 characters, and a last line that says END so that a cut paste is seen.

   A block that passes is not thereby proven: the harness is the proof, and a new block goes through it before the owner sees it (CHAT.md section 7). */
const OPEN = '([{', CLOSE = ')]}';

/** What is wrong with a block, as sentences; an empty list when nothing is. Pure. */
export function typedPasteProblems(text, { maxChars = 10000, endLine = /^-- END\b/ } = {}) {
  const out = [];
  const s = String(text == null ? '' : text);
  const lines = s.replace(/\n+$/, '').split('\n');
  if (s.length >= maxChars) out.push('the block is ' + s.length + ' characters: ' + maxChars + ' or more');
  if (/[^\x20-\x7E\n]/.test(s)) out.push('a character that is not plain ASCII (or a tab, or a carriage return)');
  if (/\$[A-Za-z_]*\$/.test(s)) out.push('dollar quoting');
  if (!endLine.test(lines[lines.length - 1] || '')) out.push('the last line does not say END');
  lines.forEach((line, i) => {
    const n = 'line ' + (i + 1) + ': ';
    if (/^[ \t]/.test(line)) out.push(n + 'does not start at the left edge');
    let depth = 0, single = false, double = false, comment = -1;
    for (let k = 0; k < line.length; k++) {
      const ch = line[k];
      if (single) { if (ch === "'") single = false; continue; }
      if (double) { if (ch === '"') double = false; continue; }
      if (ch === '-' && line[k + 1] === '-') { comment = k; break; }
      if (ch === "'") single = true;
      else if (ch === '"') double = true;
      else if (OPEN.includes(ch)) depth++;
      else if (CLOSE.includes(ch)) { depth--; if (depth < 0) { out.push(n + 'closes a bracket that was opened on another line'); depth = 0; } }
    }
    if (single || double) out.push(n + 'a quote is left open at the end of the line');
    if (depth > 0) out.push(n + 'a bracket is left open at the end of the line');
    if (comment >= 0 && /[()\[\]{}'"`]/.test(line.slice(comment))) out.push(n + 'a bracket or a quote inside a comment');
  });
  return out;
}

/* THE COMMAND LINE:  node tools/paste-checks/lint.mjs <file> [<file> ...]
   One line a file: "shape OK", or what is wrong with it. Exit 0 when every file is clean, 1 when any file has a problem, 2 when no file was named or
   one could not be read. Until 19 December 2026 this file had no command line at all: run this way it did nothing and exited 0, and "lint-clean" was
   written of files it had never read (docs/HANDOFF.md Part 241, addendum 1). A check that cannot say no is not a check; this one says no. It runs only
   when the file is the program itself, so importing typedPasteProblems (the tests do) runs nothing. */
if (typeof process !== 'undefined' && process.argv && process.argv[1]) {
  const { pathToFileURL } = await import('node:url');
  if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const fs = await import('node:fs');
    const files = process.argv.slice(2);
    let code = 0;
    if (!files.length) { console.error('usage: node tools/paste-checks/lint.mjs <file> [<file> ...]'); code = 2; }
    for (const f of files) {
      let text = null;
      try { text = fs.readFileSync(f, 'utf8'); } catch (e) { console.error(f + ': could not be read (' + ((e && e.code) || 'error') + ')'); code = 2; continue; }
      const problems = typedPasteProblems(text);
      console.log(f + ': ' + (problems.length ? problems.join(' | ') : 'shape OK'));
      if (problems.length && code === 0) code = 1;
    }
    process.exitCode = code;
  }
}
