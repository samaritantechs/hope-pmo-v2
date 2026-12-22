/* THE PHONE'S READING OF MOBILE DATA USE, CHECKED ON AN ORDINARY MACHINE (handbook Part 269).

   The Bundle Report's request card asks the installed app for the apps that used the most mobile data this month (HopeCallsBridge.getAppUsage). What
   DECIDES there (what is counted, how it is ranked, how it is written) is AppUsage.java, plain Java with no Android in it; the Android half that asks the
   phone's counters is UsageReader.java. No test of the regular run can run Java (a deploy machine has no JDK), so this is the kept check, and what it
   proves is handed to the regular run in a file. It needs a JDK (17 or newer: `javac` and `java` on the PATH).

     node tools/android-checks/app-usage.mjs             the RULES: AppUsage.java is compiled and its cases are run (AppUsageCheck.java, beside this file);
                                                         what it WRITES for a few phones is read with JSON.parse and handed to the SERVER's own rule
                                                         (api/_lib/bundle.js, cleanUsage and mbDecision), and compared with app-usage-samples.json
     node tools/android-checks/app-usage.mjs --write     the same, and writes app-usage-samples.json (after a change of what the phone writes)
     node tools/android-checks/app-usage.mjs --compile   and the whole app is compiled against the Android framework classes, with the stand-ins for the
                                                         three androidx classes it uses (tools/android-checks/stubs); name the framework jar (Robolectric's
                                                         "android-all", about 185 MB, from Maven Central) with ANDROID_ALL_JAR, or pass --download

   WHAT THE COMPILE IS NOT: the real build. It reads no resource, no manifest, runs no lint and makes no APK. It says "this Java is well-formed against
   Android 15's own classes". The workflow "Build HOPE Calls APK" is still run on the branch before anything under android/ is merged: merging hands the
   new app to every handset. And nothing here has a phone: what the counters say on a real one is not checked by any of this.

   test/app-usage-app.test.mjs holds the app's sources, the manifest, the page's side of the bridge and app-usage-samples.json in the regular run. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const SRC = path.join(ROOT, 'android/app/src/main/java/com/samaritantechs/hopecalls');
const SAMPLES = path.join(HERE, 'app-usage-samples.json');
const ARGS = process.argv.slice(2);
const ALL_VERSION = '15-robolectric-12650502';
const ALL_URL = 'https://repo1.maven.org/maven2/org/robolectric/android-all/' + ALL_VERSION + '/android-all-' + ALL_VERSION + '.jar';

let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) { pass++; console.log('  pass ' + name); } else { fail++; console.log('  FAIL ' + name + (detail ? '\n       ' + String(detail).split('\n').slice(0, 12).join('\n       ') : '')); } };
const run = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, JAVA_TOOL_OPTIONS: '' } }); return { status: r.status, out: ((r.stdout || '') + (r.stderr || '')), missing: r.error && r.error.code === 'ENOENT' }; };
const javaFiles = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? javaFiles(path.join(dir, e.name)) : (e.name.endsWith('.java') ? [path.join(dir, e.name)] : []));

const jv = run('javac', ['-version']);
if (jv.missing) { console.log('No JDK on this machine (javac is not on the PATH): nothing was checked. Install a JDK 17 or newer and run this again.'); process.exit(2); }
console.log('javac: ' + jv.out.trim());

// ---- 1. the rules
console.log('\nTHE RULES OF THE READING (AppUsage.java, run on this machine)');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hope-usage-'));
const rulesFile = path.join(SRC, 'AppUsage.java');
const rulesSrc = fs.readFileSync(rulesFile, 'utf8');
check('AppUsage.java is plain Java: it imports nothing of Android and nothing but java.util', !/^\s*import\s+(?!java\.util\.)/m.test(rulesSrc) && !/\bandroid\.|org\.json/.test(rulesSrc.replace(/\/\*[\s\S]*?\*\//g, '')), 'it must stay runnable on an ordinary machine');
const c1 = run('javac', ['--release', '17', '-proc:none', '-Xlint:-options', '-d', tmp, rulesFile, path.join(HERE, 'AppUsageCheck.java')]);
check('it compiles with its cases', c1.status === 0, c1.out);
let samples = null;
if (c1.status === 0) {
  const r1 = run('java', ['-cp', tmp, 'com.samaritantechs.hopecalls.AppUsageCheck']);
  const m = /(\d+) passed, (\d+) failed/.exec(r1.out);
  for (const line of r1.out.split('\n')) if (/^\s+FAIL /.test(line)) console.log('     ' + line.trim());
  check('every case of the rules passes' + (m ? ' (' + m[1] + ' cases)' : ''), r1.status === 0 && !!m && m[2] === '0' && Number(m[1]) >= 50, r1.out.split('\n').slice(-6).join('\n'));
  samples = {};
  for (const line of r1.out.split('\n')) { const j = /^JSON (\w+) (.*)$/.exec(line); if (j) samples[j[1]] = j[2]; }
}

// ---- 2. what the phone writes, handed to the server's own rule
console.log('\nWHAT THE PHONE WRITES, READ BY THE SERVER\'S OWN RULE (api/_lib/bundle.js)');
if (samples) {
  const { cleanUsage, mbDecision, socialList, BUNDLE_APPS_KEPT } = await import(pathToFileURL(path.join(ROOT, 'api/_lib/bundle.js')).href);
  const printed = JSON.stringify(Object.keys(samples).sort()) === JSON.stringify(['crowd', 'empty', 'nasty', 'permission', 'typical', 'twins', 'unavailable', 'unnamed'].sort());
  check('the phone printed every sample it should', printed, Object.keys(samples).join(', '));
  const NOW = Date.parse('2026-12-22T09:00:00Z');
  const since = Date.parse('2026-12-01T00:00:00+03:00'), until = NOW - 60000;
  for (const [name, text] of Object.entries(samples)) {
    let raw = null;
    try { raw = JSON.parse(text); } catch (e) { check(name + ' is JSON that JSON.parse reads', false, e.message); continue; }
    if (raw.error !== undefined) {
      check(name + ' is an error the page knows: the word is "permission" or another word it tells as "could not be read"', ['permission', 'unavailable', 'range'].includes(raw.error) && Object.keys(raw).length === 1, text);
      continue;
    }
    check(name + ': nothing but a list of apps', Object.keys(raw).join() === 'apps' && Array.isArray(raw.apps), text);
    check(name + ': every app is a package name, a name and a number of MB, and nothing else', raw.apps.every(a => Object.keys(a).join() === 'pkg,app,mb' && typeof a.pkg === 'string' && typeof a.app === 'string' && Number.isInteger(a.mb) && a.mb >= 1), text.slice(0, 300));
    check(name + ': the biggest first', raw.apps.every((a, i) => i === 0 || raw.apps[i - 1].mb >= a.mb));
    const got = cleanUsage({ since, until, apps: raw.apps }, NOW);
    check(name + ': the server takes it', got.ok === true, JSON.stringify(got).slice(0, 300));
    if (got.ok) {
      const want = raw.apps.slice(0, BUNDLE_APPS_KEPT).map(a => ({ app: a.app, pkg: a.pkg, mb: a.mb }));
      check(name + ': and keeps, in the same order, exactly the first ' + BUNDLE_APPS_KEPT + ' the phone ranked, with the same names and the same MB', JSON.stringify(got.usage.apps) === JSON.stringify(want), 'server: ' + JSON.stringify(got.usage.apps).slice(0, 400) + '\nphone:  ' + JSON.stringify(want).slice(0, 400));
      check(name + ': and the total is every app\'s MB added', got.usage.total === raw.apps.reduce((n, a) => n + a.mb, 0));
    }
  }
  if (printed) {
  // the rule that matters: what the owner's list does with what the phone wrote
  const take = name => cleanUsage({ since, until, apps: JSON.parse(samples[name]).apps }, NOW).usage;
  const list = socialList('');
  check('a phone whose biggest app is Instagram is refused by the default list (the owner\'s rule, on what the phone wrote)', mbDecision(take('typical'), list, null).state === 'refused' && mbDecision(take('typical'), list, null).top.app === 'Instagram');
  check('a phone whose biggest app nobody could name is never refused', mbDecision(take('unnamed'), list, null).state === 'ok' && mbDecision(take('twins'), list, null).state === 'ok' && mbDecision(take('crowd'), list, null).state === 'ok');
  check('and an empty list from the phone refuses nothing', mbDecision(cleanUsage({ since, until, apps: JSON.parse(samples.empty).apps }, NOW).usage, list, null).state === 'ok');
  } else check('the owner\'s list was not tried on what the phone wrote: the phone printed too few samples', false, 'see above');

  // the file the regular run reads
  const text = JSON.stringify(samples, null, 2) + '\n';
  if (ARGS.includes('--write')) { fs.writeFileSync(SAMPLES, text); console.log('  wrote ' + path.relative(ROOT, SAMPLES)); }
  const kept = fs.existsSync(SAMPLES) ? fs.readFileSync(SAMPLES, 'utf8') : '';
  check('app-usage-samples.json is what the phone writes now (run this with --write after a change of what it writes)', kept === text, kept ? 'the file differs from what AppUsage writes' : 'the file is not there');
} else {
  check('the rules ran', false, 'see above');
}

// ---- 3. the whole app, compiled
if (ARGS.includes('--compile') || ARGS.includes('--download') || process.env.ANDROID_ALL_JAR) {
  console.log('\nTHE WHOLE APP, COMPILED AGAINST THE ANDROID FRAMEWORK CLASSES');
  const jar = process.env.ANDROID_ALL_JAR || path.join(os.tmpdir(), 'android-all-' + ALL_VERSION + '.jar');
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
    check('the app\'s sources are where this looks (' + sources.length + ' files, and the two of the reading among them)', sources.length >= 9 && sources.some(f => f.endsWith('UsageReader.java')) && sources.some(f => f.endsWith('AppUsage.java')));
    const c2 = run('javac', ['--release', '17', '-proc:none', '-Xlint:-options', '-cp', jar, '-d', out, ...stubs, ...sources]);
    check('every Java file of the app compiles against Android 15\'s own classes', c2.status === 0, c2.out);
    if (c2.status === 0) {
      const made = fs.readdirSync(path.join(out, 'com/samaritantechs/hopecalls'));
      for (const cls of ['UsageReader.class', 'AppUsage.class', 'HopeCallsBridge.class', 'MainActivity.class']) check(cls + ' was made', made.includes(cls));
    }
    // the check can fail: a copy of the reader with one call misspelt must NOT compile
    const bad = fs.mkdtempSync(path.join(os.tmpdir(), 'hope-bad-'));
    const rd = fs.readFileSync(path.join(SRC, 'UsageReader.java'), 'utf8');
    const broken = rd.replace('nsm.querySummary(', 'nsm.querySumary(');
    fs.writeFileSync(path.join(bad, 'UsageReader.java'), broken);
    const others = sources.filter(f => !f.endsWith('UsageReader.java'));
    const c3 = run('javac', ['--release', '17', '-proc:none', '-Xlint:-options', '-cp', jar, '-d', fs.mkdtempSync(path.join(os.tmpdir(), 'hope-bad-out-')), ...stubs, ...others, path.join(bad, 'UsageReader.java')]);
    check('and a copy of the reader with one call misspelt does NOT compile (the check can fail)', broken !== rd && c3.status !== 0 && /querySumary/.test(c3.out), c3.out.slice(0, 300));
  }
} else {
  console.log('\n(the whole-app compile was not run: pass --compile with ANDROID_ALL_JAR set, or --download)');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
