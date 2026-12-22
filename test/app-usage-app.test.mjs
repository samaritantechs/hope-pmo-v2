/* THE APP'S SIDE OF THE BUNDLE REPORT: THE PHONE'S READING OF EACH APP'S MOBILE DATA (handbook Part 269), held where npm test runs.

     "(22) Bundle Report: ... shows ... the month's top-5 app MB usage; auto-rejects an MB request when the number one app is Instagram/Telegram/Facebook/TikTok."
                                                                                                          -- the owner, 12 December 2026, the tasking, item 22

   The request card of the Advance request screen (public/mod/advance.js, handbook Part 268) asks the installed app, through window.HopeCalls, for this month's
   mobile data of each app. This file holds the answer: the app that gives it. The Android app cannot be built or run by npm test (a deploy machine has no JDK, and
   nothing here has a phone), so what is held here is what the app's Java SAYS, read as text, and that it agrees with the page that asks and the server that is told:

     - the rules that decide (what is counted, ranked and written) are plain Java, AppUsage.java, which imports nothing of Android: tools/android-checks/app-usage.mjs
       compiles it and RUNS fifty cases and hands what it writes to the server's own rule (that needs a JDK); the file it keeps of what it wrote
       (tools/android-checks/app-usage-samples.json) is read HERE by the server's own rule, so the phone and the server cannot drift apart unseen;
     - the numbers the phone cuts at are the server's own (300 apps, 40 characters of a name, 120 of a package name);
     - the bridge has the three methods the page calls, with the types the page relies on (a boolean, not the string "0" that the page would read as true);
     - the Android half reads the SIM's own data only, asks permission before it reads, closes what it opens, and never throws, starts a thread or a service;
     - the manifest asks for the two permissions it needs and for nothing else that it did not ask for before;
     - nothing in the new Java is a route to the server, and nothing in the upload or the call app knows of any of it;
     - the helper knows what we built, in the staff's words, and says no word of the write-off;
     - the version went up, because merging anything under android/ hands the new app to every handset.

   The comments of a Java file are stripped before it is read: a pin that a comment can satisfy guards nothing. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const B = await import('../api/_lib/bundle.js');
const { FAQ } = await import('../api/_lib/claudian-faq.js');
const { CARDS } = await import('../api/_lib/claudian-cards-data.js');
const { STAFF_WORDS, findWords } = await import('./staff-words.mjs');

const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8');
const JAVA = 'android/app/src/main/java/com/samaritantechs/hopecalls/';
/** Code only: block comments and line comments out (a `//` inside a string is kept: none of these files has one outside "https://"). */
const code = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'])\/\/[^\n]*/g, '$1');
const RAW = { rules: await read(JAVA + 'AppUsage.java'), reader: await read(JAVA + 'UsageReader.java'), bridge: await read(JAVA + 'HopeCallsBridge.java') };
const MAIN = await read(JAVA + 'MainActivity.java');
const RULES = code(RAW.rules), READER = code(RAW.reader), BRIDGE = code(RAW.bridge);
const SERVER = await read('api/_lib/bundle.js');
const PAGE = await read('public/mod/advance.js');
const MANIFEST = await read('android/app/src/main/AndroidManifest.xml');
const num = (src, name) => { const m = new RegExp('(?:static final|final static)\\s+(?:int|long)\\s+' + name + '\\s*=\\s*([0-9L*\\s]+);').exec(src); assert.ok(m, name + ' is a constant of AppUsage'); return m[1].split('*').reduce((n, x) => n * Number(x.replace(/[L\s]/g, '')), 1); };
/** The body of a Java method, from its signature to the closing brace that stands at the method's own indent. */
function method(src, signature, indent = '    ') {
  const i = src.indexOf(signature);
  assert.ok(i >= 0, 'the source has ' + signature);
  const j = src.indexOf('\n' + indent + '}\n', i);
  assert.ok(j > i, signature + ' ends');
  return src.slice(i, j + indent.length + 3);
}

test('THE RULES ARE PLAIN JAVA: AppUsage.java imports nothing of Android and nothing but java.util, so it can be compiled and run on an ordinary machine', () => {
  const imports = [...RULES.matchAll(/^\s*import\s+([\w.*]+);/gm)].map(m => m[1]);
  assert.ok(imports.length >= 1 && imports.every(i => i.startsWith('java.util.')), 'only java.util: ' + imports.join(', '));
  assert.ok(!/\bandroid\.|org\.json|androidx\.|\bContext\b|\bLog\./.test(RULES), 'and nothing of Android by its full name either');
  assert.ok(!/[^\x00-\x7F]/.test(RAW.rules + RAW.reader), 'the two new classes are plain ASCII (no character a compiler could read in another code page)');
  assert.ok(!/\\u[0-9a-fA-F]{4}/.test(RAW.rules + RAW.reader), 'and no backslash-u escape, which a Java compiler reads even inside a comment');
});

test('THE NUMBERS THE PHONE CUTS AT ARE THE SERVER\'S OWN: 300 apps, 40 characters of a name, 120 of a package name, a MB of 1,048,576 bytes', () => {
  assert.equal(num(RULES, 'MAX_APPS'), 300, 'the phone keeps at most the 300 apps the server reads');
  assert.match(serverCleanUsage(), /\.slice\(0,\s*300\)/, 'and the server reads 300');
  assert.equal(num(RULES, 'MAX_NAME'), 40); assert.match(serverCleanUsage(), /one\(a\.app,\s*40\)/, 'a name is cut at 40 on both sides');
  assert.equal(num(RULES, 'MAX_PKG'), 120); assert.match(serverCleanUsage(), /\[A-Za-z0-9\._-\]\{1,120\}/, 'a package name is the plain kind of at most 120, on both sides');
  assert.equal(num(RULES, 'BYTES_PER_MB'), 1048576);
  assert.equal(num(RULES, 'MAX_DEFAULT'), 60, 'the page asks for 60 and the rules default to 60');
  assert.ok(num(RULES, 'MAX_DEFAULT') <= num(RULES, 'MAX_APPS'));
  assert.equal(num(RULES, 'FIRST_SDK'), 29, 'a null subscriber id means every mobile network from Android 10 (API 29) on, and nothing before');
  // the names of the three errors are the page's: "permission" is told apart, any other word is "could not be read"
  assert.match(RULES, /ERR_PERMISSION\s*=\s*"permission"/); assert.match(RULES, /ERR_UNAVAILABLE\s*=\s*"unavailable"/); assert.match(RULES, /ERR_RANGE\s*=\s*"range"/);
  assert.match(PAGE, /raw\.error === 'permission'/, 'the page tells "permission" apart from the rest');
});
function serverCleanUsage() {
  const a = SERVER.indexOf('function cleanUsage'), b = SERVER.indexOf('\n}\n', a);
  assert.ok(a > 0 && b > a, 'the server\'s cleanUsage was found');
  return SERVER.slice(a, b + 3);
}

test('THE PHONE WRITES WHAT THE PAGE READS AND THE SERVER ACCEPTS: the keys, the types, and the samples the kept check printed', () => {
  // the three keys, in the order the page and the server read them
  const json = method(RULES, 'static String json(');
  for (const k of ['"pkg"', '"app"', '"mb"']) assert.ok(json.includes(k.replace(/"/g, '\\"')), 'the writer says ' + k);
  assert.match(PAGE, /a\.app \|\| a\.pkg/); assert.match(PAGE, /money\(a\.mb\)/, 'the page reads app, pkg and mb');
  assert.match(SERVER, /a\.pkg/); assert.match(SERVER, /a\.mb/);
});

test('THE SAMPLES THE PHONE WROTE ON A REAL RUN OF ITS RULES ARE ACCEPTED BY THE SERVER\'S OWN RULE, and the owner\'s list does with them what it should', async () => {
  const samples = JSON.parse(await read('tools/android-checks/app-usage-samples.json'));
  assert.deepEqual(Object.keys(samples).sort(), ['crowd', 'empty', 'nasty', 'permission', 'twins', 'typical', 'unavailable', 'unnamed']);
  const NOW = Date.parse('2026-12-22T09:00:00Z'), since = Date.parse('2026-12-01T00:00:00+03:00'), until = NOW - 60000;
  const list = B.socialList('');
  for (const [name, text] of Object.entries(samples)) {
    const raw = JSON.parse(text);
    assert.doesNotMatch(text, /[^\x00-\x7F]/, name + ' is plain ASCII: every other character is a JSON escape');
    if (raw.error !== undefined) { assert.deepEqual(Object.keys(raw), ['error']); assert.ok(['permission', 'unavailable', 'range'].includes(raw.error)); continue; }
    assert.deepEqual(Object.keys(raw), ['apps']);
    raw.apps.forEach((a, i) => {
      assert.deepEqual(Object.keys(a), ['pkg', 'app', 'mb'], name + ' row ' + i);
      assert.ok(Number.isInteger(a.mb) && a.mb >= 1, name + ' row ' + i + ': a whole number of MB, one at least');
      assert.ok(i === 0 || raw.apps[i - 1].mb >= a.mb, name + ': biggest first');
      assert.ok(a.app.length <= 40 && !/[\u0000-\u001f\u007f\u2028\u2029]/.test(a.app), name + ' row ' + i + ': a short plain line');
    });
    const got = B.cleanUsage({ since, until, apps: raw.apps }, NOW);
    assert.equal(got.ok, true, name + ' is taken by the server: ' + JSON.stringify(got).slice(0, 200));
    assert.deepEqual(got.usage.apps, raw.apps.slice(0, B.BUNDLE_APPS_KEPT).map(a => ({ app: a.app, pkg: a.pkg, mb: a.mb })), name + ': the server keeps the first ' + B.BUNDLE_APPS_KEPT + ' the phone ranked, as they are');
    assert.equal(got.usage.total, raw.apps.reduce((n, a) => n + a.mb, 0), name + ': and the total is every app added');
  }
  const take = name => B.cleanUsage({ since, until, apps: JSON.parse(samples[name]).apps }, NOW).usage;
  const typical = B.mbDecision(take('typical'), list, null);
  assert.equal(typical.state, 'refused'); assert.equal(typical.top.app, 'Instagram', 'a phone whose biggest app is Instagram is refused, on what the phone wrote');
  for (const n of ['unnamed', 'twins', 'crowd', 'empty']) assert.equal(B.mbDecision(take(n), list, null).state, 'ok', n + ' refuses nothing');
  assert.equal(B.mbDecision(take('nasty'), list, null).state, 'ok', 'a name with a quote, a backslash and an emoji in it is read and refuses nothing');
});

test('THE CARD TELLS THE TRUTH ABOUT WHAT GOES WITH AN MB REQUEST: the names and MB of the apps the phone read, which the server cuts to the biggest ten and the accountants see five of', () => {
  // what is sent is the whole of the reading (the card asks for sixty), and only for an MB request that was read
  assert.match(PAGE, /BNR_\.usage = \{ since: since, until: until, apps: raw\.apps \}/, 'the reading is kept as the phone gave it');
  assert.match(PAGE, /usage = BNR_\.usageState === 'read' \? BNR_\.usage : null/, 'and goes only when it was read');
  assert.match(PAGE, /srv\('bundleRequest', \{[^}]*usage: usage \}/);
  // and the card says so, in both languages, before the person presses Send
  assert.ok(PAGE.includes('Majina na MB za programu zilizosomwa zinatumwa pamoja na ombi la MB; wahasibu wanaona 5 za juu.'), 'the Swahili sentence');
  assert.ok(PAGE.includes('The names and MB of the apps that were read are sent with an MB request; the accountants see the top 5.'), 'the English sentence');
  assert.ok(!/they are sent with an MB request and the accountants see them/.test(PAGE), 'the older sentence, which said only five apps were sent, is gone');
  assert.equal(B.BUNDLE_APPS_KEPT, 10, 'the server keeps ten of them');
  assert.equal(B.BUNDLE_APPS_SHOWN, 5, 'and the accountants are shown five');
});

test('THE BRIDGE HAS THE THREE METHODS THE PAGE CALLS, WITH THE TYPES THE PAGE RELIES ON', () => {
  const has = BRIDGE.match(/@JavascriptInterface\s+public boolean hasUsageAccess\(\)\s*\{\s*return UsageReader\.hasAccess\(activity\);\s*\}/);
  assert.ok(has, 'hasUsageAccess() is a boolean: the page tests it with !!, and the string "0" the older methods give would read as true');
  assert.match(BRIDGE, /@JavascriptInterface\s+public void requestUsageAccess\(\)/);
  assert.match(BRIDGE, /@JavascriptInterface\s+public String getAppUsage\(double sinceMs, double untilMs, int max\)\s*\{\s*return UsageReader\.read\(activity, sinceMs, untilMs, max\);\s*\}/,
    'getAppUsage takes the two moments as numbers (a JavaScript number is a double) and gives a JSON string');
  // the page asks for exactly those names, with the window and the number it passes
  assert.match(PAGE, /typeof b\.getAppUsage === 'function' && typeof b\.hasUsageAccess === 'function'/);
  assert.match(PAGE, /b\.requestUsageAccess\(\)/); assert.match(PAGE, /!!b\.hasUsageAccess\(\)/); assert.match(PAGE, /b\.getAppUsage\(since, until, 60\)/);
  assert.ok(60 <= num(RULES, 'MAX_APPS'));
  // the words of the one thing a person is told when the settings screen cannot be opened are the page's own
  const req = method(BRIDGE, 'public void requestUsageAccess()');
  assert.ok(req.includes('"Haikufungua mipangilio. / Could not open the settings."') && PAGE.includes("toast('Haikufungua mipangilio. / Could not open the settings.', true)"), 'the same words on the phone and on the page');
  assert.match(req, /^\s*public void requestUsageAccess\(\) \{\s*if \(UsageReader\.openSettings\(activity\)\) return;\s*try \{\s*activity\.runOnUiThread\(/, 'a screen that opened is the end of it: the toast is only for a phone with no screen to open');
  // nothing of the new methods throws, and the bridge is told the contract in its own header
  const mine = BRIDGE.slice(BRIDGE.indexOf('public boolean hasUsageAccess'), BRIDGE.indexOf('public String getAppUsage') + 200);
  assert.ok(!/\bthrow\b/.test(mine), 'house style: a method the page calls never throws');
  for (const m of ['hasUsageAccess()', 'requestUsageAccess()', 'getAppUsage(sinceMs, untilMs, max)']) assert.ok(RAW.bridge.includes(' *   ' + m), 'the class header lists ' + m);
  // the bridge is still attached once, as the one name the page uses
  assert.match(code(MAIN), /web\.addJavascriptInterface\(new HopeCallsBridge\(this, prefs\), "HopeCalls"\);/);
});

test('THE ANDROID HALF READS THE SIM\'S OWN DATA ONLY, ASKS PERMISSION FIRST, CLOSES WHAT IT OPENS AND NEVER THROWS', () => {
  const rd = method(READER, 'static String read(Context ctx, double sinceMs, double untilMs, int max)');
  // mobile only, by the SIM: never Wi-Fi, never the network of an office
  assert.match(rd, /nsm\.querySummary\(ConnectivityManager\.TYPE_MOBILE, null, \(long\) sinceMs, \(long\) untilMs\)/);
  assert.ok(!/TYPE_WIFI|TYPE_ETHERNET|TYPE_BLUETOOTH|TYPE_VPN|querySummaryForDevice|queryDetails|querySummaryForUser/.test(READER), 'only the summary by app, only mobile');
  // the order of the doors: no context, no Android that can read, no permission, no window, and only then the counters
  const at = s => { const i = rd.indexOf(s); assert.ok(i >= 0, 'read() has ' + s); return i; };
  assert.ok(at('ctx == null') < at('AppUsage.sdkCanRead(Build.VERSION.SDK_INT)') && at('AppUsage.sdkCanRead(Build.VERSION.SDK_INT)') < at('!hasAccess(ctx)') && at('!hasAccess(ctx)') < at('AppUsage.rangeOk(sinceMs, untilMs)') && at('AppUsage.rangeOk(sinceMs, untilMs)') < at('nsm.querySummary('), 'every door is passed before the counters are asked');
  assert.match(rd, /if \(!hasAccess\(ctx\)\) return AppUsage\.error\(AppUsage\.ERR_PERMISSION\)/, 'without the switch the answer is "permission", never an empty list');
  assert.match(rd, /if \(!AppUsage\.sdkCanRead\(Build\.VERSION\.SDK_INT\)\) return AppUsage\.error\(AppUsage\.ERR_UNAVAILABLE\)/, 'an Android that cannot give the reading says so and never an empty list');
  // it closes what it opens, whatever happens in between
  assert.match(rd, /try \{[\s\S]*?hasNextBucket\(\)[\s\S]*?\} finally \{\s*stats\.close\(\);\s*\}/);
  assert.match(rd, /bucket\.getUid\(\), bucket\.getRxBytes\(\) \+ bucket\.getTxBytes\(\)/, 'what an app used is what it received and what it sent');
  // a refusal of Android is "permission"; anything else is "unavailable"; and the order is the right one (the narrower catch first)
  assert.ok(rd.indexOf('catch (SecurityException e)') > 0 && rd.indexOf('catch (SecurityException e)') < rd.indexOf('catch (Throwable t)'));
  // never starts anything of its own, never asks the person a question, never writes a thing
  assert.ok(!/new Thread|startService|startForegroundService|requestPermissions|AsyncTask|Executor|Handler|SharedPreferences|openFileOutput|FileWriter|Log\.|Toast/.test(READER), 'it reads, answers and is done');
  // reading is not looking at anything else on the phone
  assert.ok(!/CallLog|ContentResolver|LocationManager|TelephonyManager|READ_PHONE_STATE|SmsManager|getRunningTasks|UsageStatsManager/.test(READER + RULES), 'nothing of a call, a place, a message or a number');
  // the answers of the three doors that must answer
  for (const sig of ['static boolean hasAccess(Context ctx)', 'static boolean openSettings(Context ctx)']) assert.ok(method(READER, sig).includes('catch (Throwable'), sig + ' never throws');
  assert.match(method(READER, 'static boolean hasAccess(Context ctx)'), /if \(!AppUsage\.sdkCanRead\(Build\.VERSION\.SDK_INT\)\) return true;/, 'on an Android that cannot be read a switch could not help, so the page is let go on to its own "could not be read"');
  assert.match(method(READER, 'static boolean hasAccess(Context ctx)'), /MODE_DEFAULT\) \{\s*return ctx\.checkSelfPermission\(android\.Manifest\.permission\.PACKAGE_USAGE_STATS\) == PackageManager\.PERMISSION_GRANTED;/, 'the default mode is the permission\'s own state');
  assert.match(method(READER, 'static boolean hasAccess(Context ctx)'), /return mode == AppOpsManager\.MODE_ALLOWED;/, 'only the switch turned on is access');
  assert.match(method(READER, 'static boolean hasAccess(Context ctx)'), /Build\.VERSION\.SDK_INT >= Build\.VERSION_CODES\.Q\s*\?\s*ops\.unsafeCheckOpNoThrow\([\s\S]*?:\s*ops\.checkOpNoThrow\(/, 'the check that does not warn or throw, by the version');
  assert.match(method(READER, 'static boolean openSettings(Context ctx)'), /Settings\.ACTION_USAGE_ACCESS_SETTINGS, Uri\.parse\("package:" \+ ctx\.getPackageName\(\)\)[\s\S]*?new Intent\(Settings\.ACTION_USAGE_ACCESS_SETTINGS\)/, 'this app\'s own entry where the phone has one, the list where it has not');
  // the names of the apps: the first package of the uid, its label, and the package name when the label cannot be had
  const names = method(READER, 'private static String[] namesOf(PackageManager pm, int uid)');
  assert.match(names, /pm\.getPackagesForUid\(uid\)/); assert.match(names, /pm\.getApplicationLabel\(info\)/); assert.match(names, /String label = pkg;/);
  assert.match(names, /if \(shown != null\) label = shown\.toString\(\);/, 'the label the phone shows is the name, and the package name only stands in when there is none');
  assert.match(names, /return new String\[\] \{ pkg, label \};/, 'the package and then the label: the order AppUsage.answer reads them in');
  // the number of apps the page asked for is the one the rules cut at, and the names are asked of the rules through the one door
  assert.match(rd, /return AppUsage\.answer\(sums, new AppUsage\.Namer\(\) \{\s*public String\[\] names\(int uid\) \{ return namesOf\(pm, uid\); \}\s*\}, max\);/, 'what the page asked for (max) is what is used, never a number of the reader\'s own');
  // the screen: this app's own entry first and the list second; "true" only after a screen was started, "false" for nothing to start from or no screen at all
  const os = method(READER, 'static boolean openSettings(Context ctx)');
  assert.match(os, /if \(ctx == null\) return false;/, 'no context, no screen');
  assert.match(os, /Uri\.parse\("package:" \+ ctx\.getPackageName\(\)\)\)\);\s*return true;\s*\} catch \(Throwable ignored\) \{/, 'the first screen opened is an answer of yes');
  assert.match(os, /new Intent\(Settings\.ACTION_USAGE_ACCESS_SETTINGS\)\);\s*return true;\s*\} catch \(Throwable ignored\) \{\s*return false;\s*\}/, 'the second screen is a yes too, and no screen at all is a no, which is what makes the bridge say so');
});

test('THE RULES OF THE READING NAME ONLY WHAT A PERSON IS TOLD AND WHAT THE SERVER KEEPS', () => {
  // what is counted: mobile bytes of apps, added by uid; what is not: the system\'s bookkeeping uids, an empty bucket
  assert.match(RULES, /static boolean countsAsApp\(int uid\) \{ return uid >= 0; \}/);
  assert.match(RULES, /bytes <= 0/); assert.match(RULES, /Long\.MAX_VALUE/);
  // names are looked up only for the biggest uids (a handful of lookups, never one for every uid of the phone)
  const ans = method(RULES, 'static String answer(');
  assert.match(ans, /clampMax\(max\) \+ NAMES_SPARE/); assert.match(ans, /biggest\(/);
  assert.equal(num(RULES, 'NAMES_SPARE'), 10);
  // the phone sends the biggest first and no more than the page asked for
  assert.match(method(RULES, 'static List<App> rank('), /compareTo|compare\(|Comparator|sort\(/);
});

test('THE MANIFEST ASKS FOR THE TWO PERMISSIONS THE READING NEEDS AND FOR NOTHING IT DID NOT ASK FOR BEFORE', () => {
  const names = [...MANIFEST.matchAll(/<uses-permission\s+android:name="android\.permission\.([A-Z_]+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(names, ['ACCESS_BACKGROUND_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'CAMERA', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION', 'INTERNET', 'PACKAGE_USAGE_STATS', 'POST_NOTIFICATIONS', 'QUERY_ALL_PACKAGES',
    'READ_CALL_LOG', 'RECEIVE_BOOT_COMPLETED', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS', 'REQUEST_INSTALL_PACKAGES'], 'the old twelve and the two for the reading, and not one more');
  assert.match(MANIFEST, /xmlns:tools="http:\/\/schemas\.android\.com\/tools"/, 'the tools namespace is declared once, on the manifest');
  assert.match(MANIFEST, /android\.permission\.PACKAGE_USAGE_STATS"\s+tools:ignore="ProtectedPermissions"/, 'a permission only the person can switch on is told to the checker as meant');
  assert.match(MANIFEST, /android\.permission\.QUERY_ALL_PACKAGES"\s+tools:ignore="QueryAllPackagesPermission"/);
  // what the reader uses is what the manifest lets it use
  assert.ok(READER.includes('android.Manifest.permission.PACKAGE_USAGE_STATS') && /getPackagesForUid/.test(READER));
  // no comment of the manifest holds two hyphens in a row (the manifest merger fails the whole build on one: test/android-manifest.test.mjs holds it for the file; this is for the new comment)
  for (const c of MANIFEST.match(/<!--[\s\S]*?-->/g) || []) assert.ok(!/--/.test(c.slice(4, -3)), 'a comment with a double hyphen: ' + c.slice(0, 60));
  // the people the reading reaches: the permission is asked for by the app and switched on by the person: nothing in the app's own start-up asks for it
  assert.ok(!/PACKAGE_USAGE_STATS|ACTION_USAGE_ACCESS_SETTINGS|UsageReader/.test(code(MAIN)), 'the app never opens the settings screen by itself: only the person\'s own press on the page does');
});

test('NOTHING OF THE READING IS A ROUTE TO THE SERVER, AND THE UPLOAD AND THE CALL APP DO NOT KNOW OF IT', async () => {
  for (const [f, src] of [['AppUsage.java', RULES], ['UsageReader.java', READER]]) {
    assert.ok(!/\/api\/|\.put\("fn"|HttpURLConnection|URL\(|openConnection|okhttp/.test(src), f + ' makes no request: the PAGE sends what it read, as the person\'s own request');
    assert.ok(!/hope live|HOPE Live/i.test(src), f + ' names no removed feature');
  }
  for (const f of ['api/upload.js', 'api/call.js']) {
    const s = await read(f);
    assert.ok(!/getAppUsage|hasUsageAccess|UsageReader|AppUsage|bundle/i.test(s), f + ' does not know of the reading');
  }
  const lib = (await readdir(new URL('../api/_lib/', import.meta.url))).filter(f => /^(upload|call)/.test(f));
  for (const f of lib) assert.ok(!/getAppUsage|hasUsageAccess|AppUsage/.test(await read('api/_lib/' + f)), f + ' does not know of the reading');
});

test('THE VERSION WENT UP, AND THE KEPT CHECK OF THE APP\'S RULES IS THERE: merging this hands the new app to every handset', async () => {
  const v = JSON.parse(await read('app-version.json'));
  assert.ok(v.versionCode >= 21, 'versionCode ' + v.versionCode + ': the app that reads each app\'s data is newer than app 20');
  assert.match(String(v.versionName), /^\d+\.\d+\.\d+$/);
  if (v.versionCode === 21) {
    assert.equal(v.versionName, '1.12.0');
    assert.match(v.notes, /Usage access/, 'the release note names the switch the person turns on');
    assert.match(v.notes, / \/ /, 'and says it in both languages');
    const [sw, en] = v.notes.split(' / ');
    assert.ok(sw && en, 'the Swahili first and the English after it');
    assert.match(sw, /Usage access/, 'the Swahili half names the switch (a person who reads only the Swahili must find it on the phone)');
    assert.match(en, /Usage access/, 'and so does the English half');
    assert.match(sw, /MB/); assert.match(en, /MB/);
    for (const w of ['MB', 'Advance request']) assert.ok(v.notes.includes(w), 'and names ' + w);
  }
  assert.equal(v.apkUrl, 'https://github.com/samaritantechs/hope-pmo-v2/releases/download/hope-calls-apk/HOPE-Calls.apk');
  assert.match(await read('android/app/build.gradle'), /versionCode appVersion\.versionCode\s+versionName appVersion\.versionName/);
  // the kept check: the cases, the runner and the stand-ins the whole-app compile needs
  const cases = await read('tools/android-checks/AppUsageCheck.java');
  assert.ok((cases.match(/\bcheck\("/g) || []).length >= 45, 'the cases of the rules are written down');
  for (const call of ['AppUsage.mbOf(', 'AppUsage.rank(', 'AppUsage.json(', 'AppUsage.answer(', 'AppUsage.rangeOk(', 'AppUsage.sdkCanRead(', 'AppUsage.pkgOf(', 'AppUsage.name(']) assert.ok(cases.includes(call), 'a case of ' + call);
  assert.match(cases, /new Random\(/, 'and a fuzz of phones that never threw');
  const runner = await read('tools/android-checks/app-usage.mjs');
  assert.match(runner, /com\.samaritantechs\.hopecalls\.AppUsageCheck/); assert.match(runner, /cleanUsage/); assert.match(runner, /mbDecision/); assert.match(runner, /app-usage-samples\.json/);
  assert.match(runner, /querySumary/, 'the runner proves the compile can fail: a copy of the reader with one call misspelt must not compile');
  assert.match(runner, /ANDROID_ALL_JAR/);
  const stubs = await readdir(new URL('../tools/android-checks/stubs', import.meta.url), { recursive: true });
  assert.ok(stubs.some(f => /\.java$/.test(f)), 'the stand-ins of the three androidx classes the whole-app compile needs are there');
});

test('THE HELPER KNOWS WHAT WE BUILT, IN THE PERSON\'S OWN WORDS: how to give the app the permission, what it reads and what it cannot; no word of the write-off', () => {
  const faq = FAQ.find(e => e.id === 'bundle-usage-access'), card = CARDS.find(c => c.id === 'admin-bundle-request');
  assert.ok(faq && card, 'the ready answer and the card are there');
  assert.deepEqual(faq.tabs, ['advreq'], 'for the people who hold the screen it is about, never for everybody');
  for (const k of ['any', 'call', 'portal']) assert.ok(!faq[k], 'it names the screen that holds it and is not "' + k + '"');
  assert.deepEqual(card.tabs, ['advreq']); assert.equal(card.where, 'web'); assert.equal(card.leader, false);
  // the buttons it tells a person to press are the card's own, in both languages
  const wordsOnPage = ['Give permission', 'I have given it', 'Toa ruhusa', 'Nimetoa ruhusa', 'Ask for minutes or MB', 'Omba dakika au MB'];
  for (const w of wordsOnPage) assert.ok(PAGE.includes(w), 'the page says ' + w);
  assert.ok(faq.en.a.includes('Give permission') && faq.en.a.includes('I have given it') && faq.en.a.includes('Ask for minutes or MB'), 'the English answer names the card and its two buttons');
  assert.ok(faq.sw.a.includes('Toa ruhusa') && faq.sw.a.includes('Nimetoa ruhusa') && faq.sw.a.includes('Omba dakika au MB'), 'and the Swahili answer names them as the page does');
  assert.ok(card.text.includes('Give permission') && card.text.includes('Usage access') && card.text.includes('Android 9 and older'), 'the card says the step and the limit');
  assert.ok(faq.en.a.includes('Android 9 and older') && faq.sw.a.includes('Android 9 na za zamani'), 'the limit is told the way the code holds it (FIRST_SDK 29 is Android 10)');
  // short, and none of the numbers the code may change
  for (const t of [faq.sw.a, faq.en.a]) assert.ok(t.length <= 420, 'a ready answer stays short: ' + t.length);
  for (const text of [card.text, faq.en.a, faq.sw.a, faq.en.q, faq.sw.q]) for (const n of String(text).match(/\d[\d,]*/g) || []) assert.ok(!/^(10,?000|100,?000|45|300|60|29)$/.test(n), 'a number the code may change is not in the words: ' + n);
  // never a word of the write-off, anywhere a person reads
  for (const t of [faq.sw.q, faq.sw.a, faq.en.q, faq.en.a, card.text]) assert.deepEqual(findWords(t, STAFF_WORDS), [], 'a word of the write-off in: ' + t.slice(0, 80));
});
