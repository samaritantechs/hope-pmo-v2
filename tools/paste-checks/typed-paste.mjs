/* WHAT A BLOCK LOOKS LIKE AFTER IT HAS BEEN TYPED INTO THE SQL EDITOR (docs/HANDOFF.md Part 215; the rule file beside this one says why).

     "I don't think you checked right . You can use sql if needed"   -- the owner, 13 Dec 2026

   The SQL editor the owner pastes into is Monaco. A paste that reaches it as TYPING (which is how it arrives from some phones and some clipboards) is
   changed by the editor itself: a bracket is closed for you, and when a line break follows the opening bracket the closing one is left behind, one line
   under the end of the block. Every block that failed for the owner between 9 and 13 Dec 2026 failed that way, at exactly the line this harness shows.

   It loads the real editor in a real browser, hands each file to it four ways and compares what the editor then holds with the file (leading blanks
   aside: the editor indents by itself):

     pasted                 a true paste: never changed, the control
     typed in one burst     the whole text as one piece of typing: the way that fits every result the owner has reported
     typed line by line     harsher: the editor has caught up before every line
     typed by character     harshest: and before every character

   A block for the owner must come out THE SAME in all of them. Before it judges anything the harness proves that it reproduces the fault: a small block
   with a bracket left open on its first line must come out with one `)` too many under its last line when typed in a burst, or the run stops (exit 2).
   (The first form of this harness judged its first block before the editor had loaded its language, when nothing is closed for anybody, and called it
   unchanged: the proof is now asked until it shows.)

   WHAT IT HAS SHOWN (13 Dec 2026, monaco-editor 0.52.2): typed in one burst, a bracket that is still open at the end of LINE 1 leaves its closing twin
   under the last line, whatever follows; brackets opened on later lines do not, because the editor has not caught up with them. A bracket in a comment on
   line 1 does the same. Typed line by line or by character, a bracket left open at the end of ANY line does. A quote, and a bracket inside a quote, never.

       npm i --no-save monaco-editor@0.52.2 playwright-core        (once; neither is in package.json)
       node tools/paste-checks/typed-paste.mjs db/RUN-ME-102-mark-staff-id-sign-ins.sql [more files]

   MONACO_DIR names the folder that holds monaco-editor's `min/vs` when it is installed somewhere else; CHROME names a browser when Playwright's own is
   not the one to use. Exit 0 = every file came out the same in every way; 1 = a file was changed; 2 = the harness could not run or prove itself. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);

const files = process.argv.slice(2);
if (!files.length) { console.error('usage: node tools/paste-checks/typed-paste.mjs <file> [more files]'); process.exit(2); }
const monaco = [process.env.MONACO_DIR, path.join(ROOT, 'node_modules/monaco-editor'), path.join(process.cwd(), 'node_modules/monaco-editor')]
  .filter(Boolean).find(d => fs.existsSync(path.join(d, 'min/vs/loader.js')));
if (!monaco) { console.error('monaco-editor is not installed: npm i --no-save monaco-editor@0.52.2 (or set MONACO_DIR)'); process.exit(2); }
let chromium;
for (const name of ['playwright', 'playwright-core']) { try { ({ chromium } = require(name)); break; } catch (e) { /* the next one */ } }
if (!chromium) { console.error('Playwright is not installed: npm i --no-save playwright-core'); process.exit(2); }

const vs = pathToFileURL(path.join(monaco, 'min/vs')).href;
const page = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="c" style="width:900px;height:500px"></div>
<script>var require = { paths: { vs: ${JSON.stringify(vs)} } }; window.MonacoEnvironment = { getWorkerUrl: function(){ return 'data:text/javascript;charset=utf-8,' + encodeURIComponent('self.onmessage=function(){}'); } };</script>
<script src="${vs}/loader.js"></script>
<script>require(['vs/editor/editor.main'], function(){
  window.mk = function(){ if (window.ed) window.ed.dispose(); window.ed = monaco.editor.create(document.getElementById('c'), { value: '', language: 'pgsql' }); window.ed.focus(); return true; };
  window.ready = true; });</script></body></html>`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typed-paste-'));
const html = path.join(dir, 'index.html');
fs.writeFileSync(html, page);

const WAYS = ['pasted', 'typed in one burst', 'typed line by line', 'typed by character'];
const strip = s => s.split('\n').map(l => l.replace(/^[ \t]+/, '').replace(/[ \t]+$/, '')).join('\n');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let code = 0;
try {
  const pg = await browser.newPage();
  await pg.goto(pathToFileURL(html).href);
  await pg.waitForFunction('window.ready === true', null, { timeout: 60000 });
  const through = (text, way) => pg.evaluate(async ([t, way]) => {
    window.mk();
    const m = window.ed.getModel();
    const caughtUp = () => { m.tokenization.forceTokenization(m.getLineCount()); return new Promise(r => setTimeout(r, 0)); };
    if (way === 'pasted') window.ed.trigger('keyboard', 'paste', { text: t });
    else if (way === 'typed in one burst') window.ed.trigger('keyboard', 'type', { text: t });
    else if (way === 'typed line by line') { const ls = t.split('\n'); for (let i = 0; i < ls.length; i++) { window.ed.trigger('keyboard', 'type', { text: ls[i] + (i < ls.length - 1 ? '\n' : '') }); await caughtUp(); } }
    else { for (const ch of t) { window.ed.trigger('keyboard', 'type', { text: ch }); m.tokenization.forceTokenization(m.getLineCount()); } }
    return window.ed.getValue();
  }, [text, way]);

  // THE HARNESS PROVES ITSELF FIRST: the fault it exists for must show, and a true paste must not. The editor loads a language (its brackets, its
  // tokenizer) only after the first editor of that language has been made, and until then it closes nothing: a verdict given in that moment is "same"
  // for every block there is. So the proof is asked again, for up to twenty seconds, until the editor is the editor the owner types into.
  const bad = 'create table if not exists t (\na int, primary key (a));\nselect 1;';
  const proof = { paste: false, burst: '' };
  for (let i = 0; i < 100; i++) {
    proof.burst = strip(await through(bad, 'typed in one burst'));
    if (proof.burst === strip(bad) + '\n)') break;
    await new Promise(r => setTimeout(r, 200));
  }
  proof.paste = strip(await through(bad, 'pasted')) === strip(bad);
  if (!proof.paste || proof.burst !== strip(bad) + '\n)') {
    console.error('THE HARNESS DOES NOT REPRODUCE THE FAULT (a bracket left open on line 1, typed in a burst, came out as ' + JSON.stringify(proof.burst) + '): nothing below would mean anything');
    code = 2;
  } else {
    console.log('the harness reproduces the fault: ' + JSON.stringify(bad) + ' typed in a burst ends ' + JSON.stringify(proof.burst.split('\n').slice(-2)) + '\n');
    for (const f of files) {
      const raw = fs.readFileSync(f, 'utf8');
      for (const [label, text] of [['as chat text', raw.replace(/\n+$/, '')], ['as a file', raw.replace(/\n+$/, '') + '\n']]) {
        const res = [];
        for (const way of WAYS) {
          const out = strip(await through(text, way));
          const same = out === strip(text);
          if (!same) code = code || 1;
          res.push(way + ': ' + (same ? 'same' : 'CHANGED, ends ' + JSON.stringify(out.split('\n').slice(-2))));
        }
        console.log(path.basename(f) + ' (' + label + ', ' + text.split('\n').length + ' lines)\n  ' + res.join('\n  '));
      }
    }
  }
} finally { await browser.close(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(code === 0 ? '\nevery file came out the same in every way' : code === 1 ? '\nA FILE WAS CHANGED BY THE EDITOR: it is not ready for the owner' : '');
process.exit(code);
