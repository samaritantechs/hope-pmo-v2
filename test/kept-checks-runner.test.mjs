/* The kept real-browser checks (tools/browser-checks/*.mjs) live outside `npm test` on purpose: they need a browser. On 27 Dec 2026 ten of them were found failing on
   the live code because nobody had run them since the rules they lean on changed (handbook Part 336), so they got ONE command that runs them all, one after another:
   tools/browser-checks/_run-all.mjs. What that command must never get wrong is held HERE, where npm test runs it, with no browser: made-up checks in a folder of the
   system's temporary folder stand in for the real ones (CHECKS=<folder>).

     - it runs every check of the folder and never a helper (a file whose name begins with an underscore);
     - a check that failed, one that was NOT RUN (exit code 2: something it needs is not on the machine) and one that had to be stopped at its limit are each said
       as what they are, and none of the three reads as a pass: the command's own exit code is 0 only when every check it ran passed;
     - a check stopped at its limit takes what it started with it (the browser, in a real run);
     - a check's saved output is WHOLE, also when the check prints every line at its end and exits at once (handbook Part 339);
     - A CHECK IS NEVER HANDED A REAL KEY OR A REAL DATABASE: several checks run the server's own code over the fake database, and on a machine whose environment
       holds the live keys that code would find them by name. So every name the server reads a key by must be one the command leaves out, and a NEW name the server
       reads from its environment is classified here the day it is added. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEPT = path.join(ROOT, 'tools/browser-checks');
const RUNNER = path.join(KEPT, '_run-all.mjs');
const run = (args, env) => spawnSync(process.execPath, [RUNNER, ...args], { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8', timeout: 90000 });
const POSIX = process.platform !== 'win32';          // a check is stopped by its process group, which Windows does not have

/** Every name the server's code reads from its environment by `process.env.NAME`, `process.env['NAME']` or `env('NAME')`. */
function serverEnvNames() {
  const names = new Set();
  (function walk(dir) {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) { walk(p); continue; }
      if (!/\.m?js$/.test(f.name)) continue;
      const src = fs.readFileSync(p, 'utf8');
      for (const re of [/process\.env\.([A-Z][A-Z0-9_]+)/g, /process\.env\[['"]([A-Z][A-Z0-9_]+)['"]\]/g, /\benv\('([A-Z][A-Z0-9_]+)'\)/g]) for (const m of src.matchAll(re)) names.add(m[1]);
    }
  })(path.join(ROOT, 'api'));
  return [...names].sort();
}
/* The names the server reads that hold NO key, address or password: a number of milliseconds, a count, a switch. A check may be handed these as the machine has them.
   A name that is not one of these must be left out of a check's environment by the command (its SECRETISH pattern), or be one of the two stand-ins. */
const PLAIN = n => /_BUDGET_MS$/.test(n) || n === 'CALL_SUMMARY_MAX_INFLIGHT' || n === 'HOPELOAN_ENABLED';
const STAND_IN = { SUPABASE_URL: 'https://test.invalid', SUPABASE_SERVICE_ROLE_KEY: 'test-key' };

/** Five made-up checks that need no browser: one passes (and prints the NAMES of its environment), one fails, one is not run, one hangs, and a helper. */
function madeUpChecks() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-runner-test-'));
  const write = (name, lines) => fs.writeFileSync(path.join(dir, name), lines.join('\n') + '\n');
  write('a-passes.mjs', [
    "console.log(JSON.stringify({ names: Object.keys(process.env).sort(), url: process.env.SUPABASE_URL || null, key: process.env.SUPABASE_SERVICE_ROLE_KEY || null }));",
    "console.log('3 passed, 0 failed');"]);
  write('b-fails.mjs', ["console.log('2 passed, 1 failed');", 'process.exit(1);']);
  write('c-lacks.mjs', ["console.log('NOT RUN: a file it needs is not on this machine');", 'process.exit(2);']);
  // it starts a program of its own (as a real check starts a browser), says which, and never ends
  write('d-hangs.mjs', [
    "import { spawn } from 'node:child_process';",
    "import fs from 'node:fs';",
    "import path from 'node:path';",
    "import { fileURLToPath } from 'node:url';",
    "const own = spawn(process.execPath, ['-e', 'setTimeout(function(){}, 300000)'], { stdio: 'ignore' });",
    "fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'own.pid'), String(own.pid));",
    "console.log('started');",
    'setTimeout(() => {}, 300000);']);
  write('_helper.mjs', ["console.log('a helper must never be run');", 'process.exit(1);']);
  return dir;
}
/** Is a process gone? (On Linux one that was stopped and not yet collected still has a number: its state reads Z.) */
function gone(pid) {
  try { process.kill(pid, 0); } catch (e) { return true; }
  try { return /^\d+ \(.*\) Z /.test(fs.readFileSync('/proc/' + pid + '/stat', 'utf8')); } catch (e) { return false; }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('--list names every kept check of the folder, in name order, and never a helper', () => {
  const files = fs.readdirSync(KEPT).filter(f => f.endsWith('.mjs') && !f.startsWith('_')).map(f => f.slice(0, -4)).sort();
  assert.ok(files.length >= 90, 'the folder holds the kept checks (' + files.length + ')');
  const r = run(['--list'], {});
  assert.equal(r.status, 0, r.stderr);
  const lines = r.stdout.trim().split('\n');
  assert.deepEqual(lines.slice(0, -1), files, 'every check, and only the checks');
  assert.equal(lines[lines.length - 1], files.length + ' of ' + files.length);
  assert.ok(fs.readdirSync(KEPT).some(f => f.startsWith('_') && f !== '_run-all.mjs'), 'the folder does hold a helper, so "never a helper" is a real statement');
  assert.ok(!lines.some(l => l.startsWith('_')), 'no helper is listed');
  // words choose by the START of a name
  const some = run(['--list', 'call-', 'pay-sms'], {});
  const want = files.filter(n => n.startsWith('call-') || n.startsWith('pay-sms'));
  assert.ok(want.length >= 2 && want.length < files.length);
  assert.deepEqual(some.stdout.trim().split('\n'), [...want, want.length + ' of ' + files.length]);
  const none = run(['no-check-begins-so'], {});
  assert.equal(none.status, 1, 'a word that chooses nothing is not a pass');
  assert.match(none.stdout, /No kept check begins with: no-check-begins-so/);
});

test('A CHECK THAT FAILED, ONE THAT WAS NOT RUN AND ONE THAT HAD TO BE STOPPED ARE EACH SAID AS WHAT THEY ARE, and none of them reads as a pass', { skip: !POSIX && 'process groups are POSIX' }, async () => {
  const dir = madeUpChecks(), out = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-runner-out-'));
  try {
    const r = run([], { CHECKS: dir, OUT: out, LIMIT: '5' });
    assert.equal(r.status, 1, 'four checks of which one passed is not a pass\n' + r.stdout + r.stderr);
    const line = name => r.stdout.split('\n').find(l => l.includes(' ' + name + ' ')) || '';
    assert.match(line('a-passes'), /^passed {5}/);
    assert.match(line('a-passes'), /3 passed, 0 failed$/, 'the last line the check printed is shown beside it');
    assert.match(line('b-fails'), /^FAILED {5}/);
    assert.match(line('c-lacks'), /^NOT RUN {4}/);
    assert.match(line('c-lacks'), /NOT RUN: a file it needs is not on this machine$/);
    assert.match(line('d-hangs'), /^TIMED OUT {2}/);
    assert.match(r.stdout, /\n4 run: 1 passed, 1 failed, 1 timed out, 1 not run\n/);
    assert.match(r.stdout, /\nFAILED \(read its output\): b-fails\n/);
    assert.match(r.stdout, /\nTIMED OUT \([^)]*\): d-hangs\n/);
    assert.match(r.stdout, /\nNOT RUN \([^)]*\): c-lacks\n/);
    assert.ok(!/_helper|a helper must never be run/.test(r.stdout), 'the helper was not run');
    assert.ok(!fs.existsSync(path.join(out, '_helper.txt')));
    // each check's own output is kept, and the summary with it
    assert.match(fs.readFileSync(path.join(out, 'b-fails.txt'), 'utf8'), /2 passed, 1 failed/);
    const summary = fs.readFileSync(path.join(out, 'summary.txt'), 'utf8');
    assert.match(summary, /^passed\ta-passes\t/m);
    assert.match(summary, /^TIMED OUT\td-hangs\t/m);
    assert.match(summary, /4 run: 1 passed, 1 failed, 1 timed out, 1 not run/);
    // the one that was stopped took what it had started with it
    const own = Number(fs.readFileSync(path.join(dir, 'own.pid'), 'utf8'));
    assert.ok(own > 1, 'the hanging check did start a program of its own');
    let left = true;
    for (let i = 0; i < 40 && left; i++) { left = !gone(own); if (left) await sleep(100); }
    if (left) { try { process.kill(own, 'SIGKILL'); } catch (e) { /* gone after all */ } }
    assert.equal(left, false, 'the program the stopped check had started is gone with it');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(out, { recursive: true, force: true });
  }
});

/* A CHECK'S SAVED OUTPUT IS WHOLE (handbook Part 339). The helper's check gathers its lines and prints them all at its end, then exits at once. While the command read a
   check through a pipe and copied what arrived into the file, such a check could leave with part of its lines still unsent (a program writes to a pipe in the
   background and to a file at once): on 28 Dec 2026 two of three saved outputs of that check stopped at the same line, with no summary, and the one line shown
   beside its name came from the middle of its run. The verdict was the exit code and was right each time; what was lost is what a person reads to see WHICH point
   failed. The check is handed the file itself now, both of its streams, so nothing stands between. */
test('A CHECK THAT PRINTS EVERYTHING AT ITS END AND EXITS AT ONCE KEEPS EVERY LINE: the saved output is whole, in order, and the line shown beside its name is its last', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-runner-burst-')), out = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-runner-out-'));
  const N = 6000;                                     // over a megabyte: far more than a pipe holds
  try {
    fs.writeFileSync(path.join(dir, 'a-burst.mjs'), [
      'const lines = [];',
      "for (let i = 0; i < " + N + "; i++) lines.push('ok   point ' + i + ' ' + 'x'.repeat(180));",
      'for (const l of lines) console.log(l);',
      "console.error('one line on the other stream');",
      "console.log('\\n" + N + " passed, 0 failed');",
      'process.exit(0);'].join('\n') + '\n');
    fs.writeFileSync(path.join(dir, 'b-burst-fails.mjs'), [
      "for (let i = 0; i < " + N + "; i++) console.log('ok   point ' + i + ' ' + 'x'.repeat(180));",
      "console.log('FAIL the one point that matters');",
      "console.log('\\n" + N + " passed, 1 failed');",
      'process.exit(1);'].join('\n') + '\n');
    const r = run([], { CHECKS: dir, OUT: out, LIMIT: '60' });
    assert.equal(r.status, 1, 'one of the two failed\n' + r.stdout.slice(-600) + r.stderr.slice(-600));
    const line = name => r.stdout.split('\n').find(l => l.includes(' ' + name + ' ')) || '';
    const saved = fs.readFileSync(path.join(out, 'a-burst.txt'), 'utf8').split('\n');
    const points = saved.filter(l => l.startsWith('ok   point '));
    assert.equal(points.length, N, 'every line of the check is in its saved output');
    assert.ok(points.every((l, i) => l.startsWith('ok   point ' + i + ' ') && l.length === ('ok   point ' + i + ' ').length + 180), 'each line whole, and in the order it was printed');
    assert.ok(saved.indexOf('one line on the other stream') > saved.indexOf(points[N - 1]), 'the other stream is kept too, where it was written');
    assert.equal(saved.filter(l => l.trim()).pop(), N + ' passed, 0 failed', 'the saved output ends with the check\'s own last line');
    assert.match(line('a-burst'), /^passed {5}/);
    assert.ok(line('a-burst').endsWith(N + ' passed, 0 failed'), 'and that last line is the one shown beside its name: ' + line('a-burst'));
    // the one that failed: the line that says WHICH point failed is there to be read
    const failed = fs.readFileSync(path.join(out, 'b-burst-fails.txt'), 'utf8');
    assert.match(line('b-burst-fails'), /^FAILED {5}/);
    assert.ok(line('b-burst-fails').endsWith(N + ' passed, 1 failed'));
    assert.match(failed, /\nFAIL the one point that matters\n/);
    assert.equal(failed.split('\n').filter(l => l.startsWith('ok   point ')).length, N);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('A CHECK IS NEVER HANDED A REAL KEY OR A REAL DATABASE: every name the server reads a key by is left out, and the two stand-ins are put in their place', { skip: !POSIX && 'process groups are POSIX' }, () => {
  const names = serverEnvNames();
  for (const must of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'ANTHROPIC_API_KEY', 'RESEND_API_KEY', 'VAPID_PRIVATE_KEY', 'UPLOAD_BUDGET_MS']) assert.ok(names.includes(must), 'this test can still find the names the server reads (' + must + ')');
  const dir = madeUpChecks(), out = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-runner-out-'));
  try {
    // the machine's environment, as a server's would be: every name the server reads holds something (made-up values), and so do a few of other tools
    const machine = { CHECKS: dir, OUT: out, LIMIT: '20', GH_TOKEN: 'made-up', SOME_SERVICE_PASSWORD: 'made-up', DATABASE_URL: 'made-up' };
    for (const n of names) machine[n] = 'made-up-' + n.toLowerCase();
    const r = run(['a-'], machine);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const seen = JSON.parse(fs.readFileSync(path.join(out, 'a-passes.txt'), 'utf8').split('\n')[0]);
    assert.equal(seen.url, STAND_IN.SUPABASE_URL, 'the database address a check sees is the stand-in, whatever the machine holds');
    assert.equal(seen.key, STAND_IN.SUPABASE_SERVICE_ROLE_KEY, 'and so is its key');
    const handed = names.filter(n => seen.names.includes(n) && !STAND_IN[n]);
    const wrong = handed.filter(n => !PLAIN(n));
    assert.deepEqual(wrong, [], 'the server reads ' + wrong.join(', ') + ' from its environment and a kept check would be handed it. If it holds a key, an address or a password, '
      + 'add its word to SECRETISH in tools/browser-checks/_run-all.mjs; if it holds none of those, name it in PLAIN in this test.');
    assert.ok(handed.includes('UPLOAD_BUDGET_MS'), 'a plain number is handed on as the machine has it');
    for (const n of ['GH_TOKEN', 'SOME_SERVICE_PASSWORD', 'DATABASE_URL']) assert.ok(!seen.names.includes(n), n + ' is not handed to a check either');
    assert.ok(seen.names.includes('PATH'), 'the rest of the environment is handed on');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('the legal letter check says what it lacks and how to fetch it, and that is NOT RUN (2), never a crash and never a pass', () => {
  // (the one kept check whose missing prerequisite used to read as a broken page: a "no such file" trace out of its own stand-in for cdnjs)
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-runner-libs-'));
  try {
    const r = spawnSync(process.execPath, [path.join(KEPT, 'portal-legal-pdf.mjs')], { cwd: ROOT, env: { ...process.env, LIBS: empty }, encoding: 'utf8', timeout: 60000 });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stdout, /^NOT RUN: html2canvas\.min\.js and jspdf\.umd\.min\.js not found in /);
    assert.match(r.stdout, /npm pack html2canvas@1\.4\.1/);
    assert.match(r.stdout, /npm pack jspdf@2\.5\.1/);
    // the two versions it names are the two the page itself asks for
    const legal = fs.readFileSync(path.join(ROOT, 'public/mod/legal.js'), 'utf8');
    assert.ok(legal.includes('/html2canvas/1.4.1/html2canvas.min.js') && legal.includes('/jspdf/2.5.1/jspdf.umd.min.js'), 'public/mod/legal.js still pins those two versions');
  } finally {
    fs.rmSync(empty, { recursive: true, force: true });
  }
});
