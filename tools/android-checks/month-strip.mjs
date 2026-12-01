/* THE APP'S JAVA, CHECKED ON AN ORDINARY MACHINE (handbook Part 190).

   Nothing outside GitHub's "Build HOPE Calls APK" workflow builds the Android app, and no test runs it: a mistake in its Java used to be found by the
   build, or by a phone. This check narrows that gap for the one piece of the app that DECIDES something (the month's strip on the notification bar), and
   gives any change to the app's Java a compile on this machine before it is pushed. It needs a JDK (17 or newer: `javac` and `java` on the PATH).

     node tools/android-checks/month-strip.mjs               the RULES: MonthStrip.java (plain Java, no Android in it) is compiled and its cases are
                                                             run (MonthStripCheck.java, beside this file): what the bar shows, when it is dropped,
                                                             when it asks again, and that no input can make it throw
     node tools/android-checks/month-strip.mjs --compile     and the WHOLE APP is compiled against the Android framework classes, with stand-ins for
                                                             the three androidx classes it uses (tools/android-checks/stubs). The framework classes
                                                             are Robolectric's "android-all" jar from Maven Central (about 185 MB): name the file
                                                             with ANDROID_ALL_JAR, or pass --download to fetch it into the system's temp folder.

   WHAT THE COMPILE IS NOT: the real build. It reads no resource, no manifest, runs no lint and makes no APK, and the stand-ins have only the methods
   the app calls today (a call to another androidx method fails here until the stand-in is given it: check the real signature first). It says "this
   Java is well-formed against Android 15's own classes", which is most of what breaks. The workflow is still run on the branch before anything under
   android/ is merged: merging hands the new app to every handset.

   It lives outside `npm test` because a deploy machine has no JDK; test/month-strip-app.test.mjs holds the app's sources in npm test instead. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const SRC = path.join(ROOT, 'android/app/src/main/java/com/samaritantechs/hopecalls');
const ARGS = process.argv.slice(2);
const ALL_VERSION = '15-robolectric-12650502';
const ALL_URL = 'https://repo1.maven.org/maven2/org/robolectric/android-all/' + ALL_VERSION + '/android-all-' + ALL_VERSION + '.jar';

let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('  pass ' + name); } else { fail++; console.log('  FAIL ' + name + (detail ? '\n       ' + String(detail).split('\n').slice(0, 12).join('\n       ') : '')); } };
const run = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, JAVA_TOOL_OPTIONS: '' } }); return { status: r.status, out: ((r.stdout || '') + (r.stderr || '')).split('\n').filter(l => !/^Picked up JAVA_TOOL_OPTIONS/.test(l)).join('\n'), missing: !!(r.error && r.error.code === 'ENOENT') }; };
const javaFiles = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? javaFiles(path.join(dir, e.name)) : (e.name.endsWith('.java') ? [path.join(dir, e.name)] : []));

const jv = run('javac', ['-version']);
if (jv.missing) { console.log('No JDK on this machine (javac is not on the PATH): nothing was checked. Install a JDK 17 or newer and run this again.'); process.exit(2); }
console.log('javac: ' + jv.out.trim());

// ---- 1. the rules
console.log('\nTHE RULES OF THE STRIP (MonthStrip.java, run on this machine)');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hope-strip-'));
const strip = path.join(SRC, 'MonthStrip.java');
const stripSrc = fs.readFileSync(strip, 'utf8');
check('MonthStrip.java is plain Java: it imports nothing of Android, and nothing at all', !/^\s*import\s/m.test(stripSrc), 'it must stay runnable on an ordinary machine');
const c1 = run('javac', ['--release', '17', '-proc:none', '-Xlint:-options', '-d', tmp, strip, path.join(HERE, 'MonthStripCheck.java')]);
check('it compiles with its cases', c1.status === 0, c1.out);
if (c1.status === 0) {
  const r1 = run('java', ['-cp', tmp, 'com.samaritantechs.hopecalls.MonthStripCheck']);
  const m = /(\d+) passed, (\d+) failed/.exec(r1.out);
  for (const line of r1.out.split('\n')) if (/^\s+FAIL /.test(line)) console.log('     ' + line.trim());
  check('every case of the rules passes' + (m ? ' (' + m[1] + ' cases)' : ''), r1.status === 0 && !!m && m[2] === '0' && Number(m[1]) >= 40, r1.out.split('\n').slice(-6).join('\n'));
}

// ---- 2. the whole app, compiled
if (ARGS.includes('--compile') || ARGS.includes('--download') || process.env.ANDROID_ALL_JAR) {
  console.log('\nTHE WHOLE APP, COMPILED AGAINST THE ANDROID FRAMEWORK CLASSES');
  let jar = process.env.ANDROID_ALL_JAR || path.join(os.tmpdir(), 'android-all-' + ALL_VERSION + '.jar');
  if (!fs.existsSync(jar) && ARGS.includes('--download')) {
    console.log('  fetching ' + ALL_URL + ' (about 185 MB) ...');
    const d = spawnSync('curl', ['-s', '-f', '-L', '-m', '600', '-o', jar, ALL_URL], { encoding: 'utf8' });
    if (d.status !== 0) { try { fs.rmSync(jar, { force: true }); } catch (e) { /* nothing to remove */ } }
  }
  if (!fs.existsSync(jar) || fs.statSync(jar).size < 50e6) {
    check('the Android framework classes are here', false, 'not found at ' + jar + '\nname the file with ANDROID_ALL_JAR, or pass --download (it comes from Maven Central)');
  } else {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hope-app-'));
    const sources = javaFiles(SRC), stubs = javaFiles(path.join(HERE, 'stubs'));
    check('the app\'s sources are where this looks (' + sources.length + ' files)', sources.length >= 7);
    const c2 = run('javac', ['--release', '17', '-proc:none', '-Xlint:-options', '-cp', jar, '-d', out, ...stubs, ...sources]);
    check('every Java file of the app compiles against Android 15\'s own classes', c2.status === 0, c2.out);
    if (c2.status === 0) {
      const made = fs.readdirSync(path.join(out, 'com/samaritantechs/hopecalls'));
      for (const cls of ['OfficerLocationService.class', 'MonthStrip.class', 'MainActivity.class', 'AlertPoller.class', 'Updater.class'])
        check(cls + ' was made', made.includes(cls));
    }
    // the check can fail: a copy of the service with one call misspelt must NOT compile
    const bad = fs.mkdtempSync(path.join(os.tmpdir(), 'hope-bad-'));
    const svc = fs.readFileSync(path.join(SRC, 'OfficerLocationService.java'), 'utf8');
    const broken = svc.replace('nm.notify(NOTIF_ID, buildNotification_());', 'nm.notifi(NOTIF_ID, buildNotification_());');
    fs.writeFileSync(path.join(bad, 'OfficerLocationService.java'), broken);
    const others = sources.filter(f => !f.endsWith('OfficerLocationService.java'));
    const c3 = run('javac', ['--release', '17', '-proc:none', '-Xlint:-options', '-cp', jar, '-d', fs.mkdtempSync(path.join(os.tmpdir(), 'hope-bad-out-')), ...stubs, ...others, path.join(bad, 'OfficerLocationService.java')]);
    check('and a copy with one call misspelt does NOT compile (the check can fail)', broken !== svc && c3.status !== 0 && /notifi/.test(c3.out), c3.out.slice(0, 300));
  }
} else {
  console.log('\n(the whole-app compile was not run: pass --compile with ANDROID_ALL_JAR set, or --download)');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
