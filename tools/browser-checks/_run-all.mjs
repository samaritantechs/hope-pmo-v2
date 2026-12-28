/* RUNS THE KEPT REAL-BROWSER CHECKS OF THIS FOLDER, ONE AFTER ANOTHER, AND SAYS WHAT EACH ONE DID.

   The checks live outside `npm test` on purpose: they need a browser, and npm test guards the deploy. That is also how they go stale without a word. On 27 Dec 2026
   ten of them were found failing on the live code, some of them for weeks (eight by hand, two more by this file's own first full run): a LATER rule had changed
   what the check leaned on, the machine lacked a file it needed, or the check had come to race the page's own repaint, and nobody had run it since
   (handbook Part 336; the upload check went the same way before them, Part 189). Running them all took a hundred commands, so nobody did. It is one command now:

       npm i --no-save playwright-core
       node tools/browser-checks/_run-all.mjs                    every check, in name order
       node tools/browser-checks/_run-all.mjs call- pay-sms      only the checks whose name begins with one of these words
       node tools/browser-checks/_run-all.mjs --list             name them and run nothing

   OUT=<folder> is where each check's own output is kept, one file a check, with summary.txt (a new folder under the system's temporary folder when it is not given,
   never one inside the repository). LIMIT=<seconds> is how long a check may take before it is stopped and called TIMED OUT (600; a check that needs more room
   is named in LONG below with its own). CHROME, LIBS, XLSX_JS, SHOTS and the rest are handed on to every check as they are given. With no CHROME given, the
   path a cloud machine keeps its browser at (/opt/pw-browsers/chromium) is used where it exists: four checks would otherwise ask the browser library for a browser
   of its own version, which such a machine does not have.

   NEVER TWO AT ONCE. Several checks measure time (a spinner, a hairline, a repaint a few seconds after sign-in), and two browsers on one machine make them fail for
   no reason of the page's. That is why this is a plain loop and has no "parallel" switch.

   A CHECK IS NEVER HANDED A REAL KEY OR A REAL DATABASE. Every check works on made-up people over the repository's own fake database, and several run the server's
   own code. So whatever the machine's environment holds, a check is started WITHOUT every variable whose name reads like a key, a secret, a token, a password or a
   database (SECRETISH below; the names the server reads its keys by are all among them, and test/kept-checks-runner.test.mjs fails when one is not), and WITH the
   stand-in address and key each check would fall back to by itself. git's own GIT_CONFIG_* set is left whole: one check reads an old page out of the history.

   What a check's own exit code means, here and when it is run by hand: 0 = everything passed; 2 = NOT RUN, something it needs is not on this machine and it says
   what (the upload checks' spreadsheet reader, XLSX_JS; the legal letter's two libraries, LIBS); anything else = it failed, or broke.
   This file's own exit code: 0 when every check it ran passed, 1 otherwise. A check that was NOT RUN is not a pass: it is listed apart, and the code is 1.

   A file whose name begins with an underscore is a helper of the checks (this one, _phone-signed-in.mjs) and is never run. CHECKS=<folder> runs the files of another
   folder in this one's place: it is there for this file's own test, which runs made-up checks that need no browser. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DIR = process.env.CHECKS ? path.resolve(process.env.CHECKS) : HERE;
const LIMIT = Math.max(1, Number(process.env.LIMIT) || 600);
/* seconds. The helper's check takes about three minutes when it passes. A step of it that fails first waits out its own timeout (nine seconds and more), so a run
   in which much fails takes far longer: it is given the room to finish, because what such a run is for is to say WHICH steps failed. */
const LONG = { 'claudian-bubble': 2700 };
const SECRETISH = /KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL|SUPABASE|DATABASE_URL|POSTGRES|ANTHROPIC|VAPID/i;
// lines a cloud machine's network proxy adds under a browser run; they are not the check's and are left out of the one line shown for it
const NOISE = /^\[agent-proxy\]|^- |^If a host|^Use the Read/;

const words = process.argv.slice(2).filter(a => !a.startsWith('-'));
const all = fs.readdirSync(DIR).filter(f => f.endsWith('.mjs') && !f.startsWith('_')).map(f => f.slice(0, -4)).sort();
const list = words.length ? all.filter(n => words.some(w => n.startsWith(w))) : all;
if (process.argv.includes('--list')) { for (const n of list) console.log(n); console.log(list.length + ' of ' + all.length); process.exit(0); }
if (!list.length) { console.log('No kept check begins with: ' + words.join(', ')); process.exit(1); }

const OUT = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'hope-kept-checks-'));
fs.mkdirSync(OUT, { recursive: true });
const env = {};
for (const k of Object.keys(process.env)) if (!SECRETISH.test(k) || /^GIT_CONFIG_/.test(k)) env[k] = process.env[k];
env.SUPABASE_URL = 'https://test.invalid';
env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
if (!env.CHROME && fs.existsSync('/opt/pw-browsers/chromium')) env.CHROME = '/opt/pw-browsers/chromium';

let running = null;                                 // the check that is running now: stopped with this file when this file is stopped
const stopGroup = child => { try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { try { child.kill('SIGKILL'); } catch (e2) { /* already gone */ } } };
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { if (running) stopGroup(running); process.exit(130); });

/** The end of a saved output: its last `n` bytes as text ('' when it cannot be read). */
function tailOf(file, n) {
  try {
    const fd = fs.openSync(file, 'r');
    try {
      const size = fs.fstatSync(fd).size, len = Math.min(n, size), b = Buffer.alloc(len);
      fs.readSync(fd, b, 0, len, size - len);
      return b.toString('utf8');
    } finally { fs.closeSync(fd); }
  } catch (e) { return ''; }
}

function runOne(name) {
  return new Promise(resolve => {
    const started = Date.now();
    const file = path.join(OUT, name + '.txt');
    /* THE CHECK WRITES TO ITS OWN FILE, AND NOTHING STANDS BETWEEN (handbook Part 339). Its output used to come here through a pipe and be copied into the file. A
       check that gathers its lines, prints them all at its end and exits at once (the helper's does) could leave with part of them still unsent, because a program
       writes to a pipe in the background and to a file at once: on 28 Dec 2026 two of three saved outputs of that check stopped at the same line, with no summary,
       and the line shown beside its name came from the middle of its run. Both of its streams go to the one file, in the order they were written. */
    const fd = fs.openSync(file, 'w');
    // its own process group, so that a check stopped at its limit takes its browser with it (and nothing this file did not start)
    const child = spawn(process.execPath, [path.join(DIR, name + '.mjs')], { cwd: ROOT, env, stdio: ['ignore', fd, fd], detached: true });
    fs.closeSync(fd);                                // the check holds its own copy of the open file
    running = child;
    let timedOut = false, done = false;
    const timer = setTimeout(() => { timedOut = true; stopGroup(child); }, (LONG[name] || LIMIT) * 1000);
    const finish = code => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      running = null;
      if (child.pid) stopGroup(child);              // a browser a broken check left behind goes with it
      const last = tailOf(file, 6000).split('\n').map(l => l.trim()).filter(l => l && !NOISE.test(l)).pop() || '';
      const what = timedOut ? 'TIMED OUT' : code === 0 ? 'passed' : code === 2 ? 'NOT RUN' : 'FAILED';
      resolve({ name, what, code, secs: Math.round((Date.now() - started) / 1000), last: last.slice(0, 150) });
    };
    child.on('error', e => {
      try { fs.appendFileSync(file, '\ncould not be started: ' + String((e && e.message) || e) + '\n'); } catch (e2) { /* the verdict below still says it */ }
      finish(1);
    });
    child.on('close', finish);
  });
}

console.log(list.length + ' kept check' + (list.length === 1 ? '' : 's') + (list.length === all.length ? '' : ' of ' + all.length) + ', one after another. Each one\'s own output is in ' + OUT);
const results = [];
for (const name of list) {
  const r = await runOne(name);
  results.push(r);
  console.log((r.what + '          ').slice(0, 10) + ' ' + (name + ' '.repeat(46)).slice(0, 46) + String(r.secs).padStart(5) + ' s   ' + r.last);
}
const of = what => results.filter(r => r.what === what);
const lines = [results.length + ' run: ' + of('passed').length + ' passed, ' + of('FAILED').length + ' failed, ' + of('TIMED OUT').length + ' timed out, ' + of('NOT RUN').length + ' not run'];
if (of('FAILED').length) lines.push('FAILED (read its output): ' + of('FAILED').map(r => r.name).join(', '));
if (of('TIMED OUT').length) lines.push('TIMED OUT (stopped at its limit; LIMIT=<seconds> gives more): ' + of('TIMED OUT').map(r => r.name).join(', '));
if (of('NOT RUN').length) lines.push('NOT RUN (something it needs is not on this machine; its output says what): ' + of('NOT RUN').map(r => r.name).join(', '));
console.log('\n' + lines.join('\n'));
fs.writeFileSync(path.join(OUT, 'summary.txt'), results.map(r => r.what + '\t' + r.name + '\t' + r.secs + ' s\t' + r.last).join('\n') + '\n\n' + lines.join('\n') + '\n');
process.exit(of('passed').length === results.length ? 0 : 1);
