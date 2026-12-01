/* THE APP'S SIDE OF THE MONTH'S STRIP (handbook Part 190), held where npm test runs.

   The Android app cannot be built or run by npm test (a deploy machine has no JDK, and nothing here has a phone). What CAN be held here is what the app's
   Java says, read as text, and that it agrees with the server it talks to:

     - the rules live in MonthStrip.java, which is plain Java (tools/android-checks/month-strip.mjs compiles and RUNS it; that check needs a JDK);
     - the service only wires a clock, one request and the bar to it, and nothing about the strip can stop the service or the app;
     - the app reads exactly the fields the server answers, follows the pace the server names, and never cuts the server's words;
     - the bar keeps the plain line the owner asked for ("Hope pmo is auto updating data") whenever there is no strip;
     - the version went up, because merging anything under android/ hands the new app to every handset.

   The comments of a Java file are stripped before it is read: a pin that a comment can satisfy guards nothing. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, stripLine, STRIP_TEXT, STRIP_BIG_ALL, STRIP_BIG_OWN } = await import('../api/_lib/portal-core.js');
const { APP_BACKGROUND_FNS } = await import('../api/_lib/link-gate.js');

const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8');
const JAVA = 'android/app/src/main/java/com/samaritantechs/hopecalls/';
/** Code only: block comments and line comments out (a `//` inside a string is kept: none of these files has one outside "https://"). */
const code = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'])\/\/[^\n]*/g, '$1');
const SERVICE = code(await read(JAVA + 'OfficerLocationService.java'));
const STRIP = code(await read(JAVA + 'MonthStrip.java'));
const CORE = await read('api/_lib/portal-core.js');
/** The body of a Java method, from its signature to the closing brace at its own indent. */
function method(src, signature) {
  const i = src.indexOf(signature);
  assert.ok(i >= 0, 'the service has ' + signature);
  const j = src.indexOf('\n    }\n', i);
  assert.ok(j > i, signature + ' ends');
  return src.slice(i, j + 7);
}
const ms = (src, name) => { const m = new RegExp('static final long ' + name + ' = ([0-9* L]+);').exec(src); assert.ok(m, name + ' is a constant'); return m[1].split('*').reduce((n, x) => n * Number(String(x).replace(/L/g, '').trim()), 1); };

test('THE RULES ARE PLAIN JAVA: MonthStrip.java imports nothing, so it can be compiled and run on an ordinary machine, and its numbers are the ones the handbook names', () => {
  assert.ok(!/^\s*import\s/m.test(STRIP), 'no import at all: not Android, not org.json');
  assert.ok(!/android\.|org\.json|Context|Notification/.test(STRIP), 'and nothing of Android by its full name either');
  assert.equal(ms(STRIP, 'EVERY_MS'), 30 * 60000, 'half an hour when the server names no pace');
  assert.equal(ms(STRIP, 'SOON_MS'), 5 * 60000, 'five minutes after a failure of the road');
  assert.equal(ms(STRIP, 'MIN_MS'), 2 * 60000, 'never sooner than two minutes');
  assert.equal(ms(STRIP, 'MAX_MS'), 6 * 3600000, 'never later than six hours');
  assert.equal(ms(STRIP, 'STALE_MS'), 6 * 3600000, 'figures older than six hours are not shown');
  assert.match(STRIP, /return status == 401 \|\| status == 403 \|\| status == 503 \|\| status == 400 \|\| status == 404;/, 'what counts as a refusal');
  assert.match(STRIP, /if \(title\.isEmpty\(\) \|\| code\.isEmpty\(\) \|\| codeNow == null \|\| !code\.equals\(codeNow\)\) return false;/, 'a strip shows only for the code it was asked for');
  assert.match(STRIP, /MonthStrip held = \(prev == null \|\| !prev\.code\.equals\(c\)\) \? NONE : prev;/, 'and another person\'s strip is never kept');
});

test('THE SERVICE ASKS THE ONE FUNCTION, THE WAY ITS POSITION REPORT IS SENT, AND READS EXACTLY WHAT THE SERVER ANSWERS', async () => {
  const ask = method(SERVICE, 'private void askStrip_(String code, String base)');
  assert.match(ask, /body\.put\("code", code\);\s*body\.put\("fn", "monthStrip"\);\s*body\.put\("args", new JSONObject\(\)\);/);
  assert.match(ask, /new URL\(base\.replaceAll\("\/\+\$", ""\) \+ "\/api\/portal"\)\.openConnection\(\)/, 'the portal\'s door of the address the app is set to, like the beat');
  assert.match(ask, /c\.setConnectTimeout\(15000\);\s*c\.setReadTimeout\(20000\);/, 'it never waits for ever (the server waits eight seconds at most)');
  assert.ok(!/setRequestProperty\(\s*"User-Agent"/.test(SERVICE), 'no user agent of its own');
  assert.ok(APP_BACKGROUND_FNS.includes('monthStrip'), 'and the app-only rule knows the request is the app\'s own');
  // the fields it reads are fields of the server's answer (a server without the migrations, whose month is "not yet": the keys are the same)
  const reads = [...ask.matchAll(/(?:optBoolean|optLong|str_)\(\s*(?:j,\s*)?"([a-z]+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(reads, ['again', 'big', 'ok', 'ready', 'text', 'title'], 'what the app reads');
  const db = fakeDb({ teams: [{ team: 'KONGOWE' }], access_codes: [], roles: [], settings: [], loans: [], repayment_snapshots: [], defaulter_snapshots: [], followup_status: [],
    followup_comments: [], call_agents: [], received_payments: [], complaints: [], restructures: [], demand_notices: [], abnormal_payments: [], call_users: [], call_logs: [] });
  const answer = await portalApi(db, { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'] }, 'monthStrip', {}, Date.parse('2026-07-24T09:00:00Z'));
  for (const k of reads) assert.ok(k in answer, 'the server answers `' + k + '`');
  assert.equal(typeof answer.ok, 'boolean'); assert.equal(typeof answer.ready, 'boolean'); assert.equal(typeof answer.again, 'number');
  for (const k of ['title', 'text', 'big']) assert.equal(typeof answer[k], 'string', k + ' is always text, never null (org.json would hand the app the word "null")');
  assert.match(SERVICE, /return \(j == null \|\| j\.isNull\(key\)\) \? "" : j\.optString\(key, ""\);/, 'and a null would still be read as nothing');
});

test('NOTHING ABOUT THE STRIP CAN STOP THE SERVICE OR THE APP: every way in is guarded, and the strip never stops, restarts or re-registers anything', () => {
  // the three ways in: the clock, a position fix, a sign-in
  assert.equal((SERVICE.match(/try \{ maybeAskStrip_\(\); \} catch \(Throwable ignored\)/g) || []).length, 2, 'the clock and the position fix both guard the ask');
  assert.equal((SERVICE.match(/try \{ stripSignIn_\(\); \} catch \(Throwable ignored\)/g) || []).length, 1, 'and so does a sign-in');
  assert.equal((SERVICE.match(/\bmaybeAskStrip_\(\)/g) || []).length, 3, 'maybeAskStrip_ is called from those two places only (and declared once)');
  assert.equal((SERVICE.match(/\bstripSignIn_\(\)/g) || []).length, 2);
  const ask = method(SERVICE, 'private void askStrip_(String code, String base)');
  assert.match(ask, /^private void askStrip_\(String code, String base\) \{\s*try \{/, 'the whole request is inside one guard');
  assert.match(ask, /\} catch \(Throwable ignored\) \{\s*\} finally \{\s*stripAsking = false;\s*\}\s*\}\s*$/, 'that catches everything and always lets the next ask happen');
  const show = method(SERVICE, 'private void showStrip_()');
  assert.match(show, /try \{[\s\S]*nm\.notify\(NOTIF_ID, buildNotification_\(\)\);[\s\S]*\} catch \(Throwable ignored\)/, 'redrawing the bar is guarded');
  // the strip's own methods never stop the service, ask for a permission, or touch the location updates
  const own = [ask, show, method(SERVICE, 'private void maybeAskStrip_()'), method(SERVICE, 'private void stripSignIn_()')].join('\n');
  for (const word of ['stopSelf', 'stopForeground', 'startForeground', 'requestLocationUpdates', 'removeUpdates', 'requestPermissions', 'System.exit', 'throw ']) {
    assert.ok(!own.includes(word), 'the strip\'s code never says ' + word.trim());
  }
  assert.equal((SERVICE.match(/stopSelf\(\)/g) || []).length, 2, 'the service stops itself in the two places it always did (no location permission; signed out), and nowhere new');
  // one ask at a time, and an answer for somebody who has since signed out or been replaced is dropped
  assert.match(method(SERVICE, 'private void maybeAskStrip_()'), /if \(stripAsking \|\| prefs == null\) return;/);
  assert.match(ask, /if \(prefs != null && code\.equals\(prefs\.getString\("officerCode", ""\)\)\) \{\s*strip = MonthStrip\.after\(strip, code, status, ok, ready, title, text, big, now\);\s*stripNextAt = now \+ MonthStrip\.nextDelayMs\(status, ok, again\);\s*\}/);
  assert.match(method(SERVICE, 'private void stripSignIn_()'), /if \(s != MonthStrip\.NONE && !s\.code\.equals\(code\)\) \{ strip = MonthStrip\.NONE; showStrip_\(\); \}/, 'a sign-in drops another person\'s strip at once');
  // the clock is cleared when the service ends
  assert.match(SERVICE, /try \{ if \(handler != null\) handler\.removeCallbacksAndMessages\(null\); \} catch \(Throwable ignored\)/);
});

test('THE BAR: the figures are its first line when there is a strip for the person signed in, and otherwise it says exactly what the owner asked it to say', () => {
  assert.match(SERVICE, /private static final String PLAIN_TITLE = "HOPE PMO";/);
  assert.match(SERVICE, /private static final String PLAIN_TEXT = "Inasasisha data \/ auto updating data";/, '"at least say Hope pmo is auto updating data": the owner\'s line stays');
  const build = method(SERVICE, 'private Notification buildNotification_()');
  assert.match(build, /on = prefs != null && s\.shows\(prefs\.getString\("officerCode", ""\), System\.currentTimeMillis\(\)\);/, 'a strip is shown only when MonthStrip says so, for the code signed in now');
  assert.match(build, /\.setContentTitle\(on \? s\.title : PLAIN_TITLE\)/);
  assert.match(build, /\.setContentText\(on && !s\.text\.isEmpty\(\) \? s\.text : PLAIN_TEXT\)/);
  assert.match(build, /if \(on\) b\.setStyle\(new NotificationCompat\.BigTextStyle\(\)\.bigText\(\(s\.big\.isEmpty\(\) \? s\.text : s\.big\) \+ "\\n" \+ PLAIN_TEXT\)\);/, 'pulled open it still says the plain line');
  // as quiet as it always was: the same channel and entry, minimum priority, silent, never alerting again, ongoing
  assert.match(SERVICE, /private static final String CHANNEL_ID = "hope_pmo_sync";/, 'the same channel: a new one would reset what people chose for it');
  assert.match(SERVICE, /private static final int NOTIF_ID = 4471;/, 'the same entry: the strip is not a second notification');
  for (const call of ['.setPriority(NotificationCompat.PRIORITY_MIN)', '.setSilent(true)', '.setOnlyAlertOnce(true)', '.setShowWhen(false)', '.setOngoing(true)', '.setContentIntent(pi)']) {
    assert.ok(build.includes(call), 'the bar\'s entry still has ' + call);
  }
  assert.equal((SERVICE.match(/new NotificationChannel\(/g) || []).length, 1, 'one channel, made once');
  assert.match(SERVICE, /NotificationManager\.IMPORTANCE_MIN/);
});

test('THE APP FOLLOWS THE SERVER: the pace the server names is inside the app\'s bounds, and the server\'s words are never cut by the app', () => {
  const again = /const STRIP_AGAIN_S = (\d+), STRIP_AGAIN_SOON_S = (\d+);/.exec(CORE);
  assert.ok(again, 'the server names its two paces');
  const lo = ms(STRIP, 'MIN_MS') / 1000, hi = ms(STRIP, 'MAX_MS') / 1000;
  for (const s of [Number(again[1]), Number(again[2])]) assert.ok(s >= lo && s <= hi, s + ' seconds is between ' + lo + ' and ' + hi + ': the app asks exactly when the server says');
  const maxLine = Number(/static final int MAX_LINE = (\d+), MAX_BIG = (\d+);/.exec(STRIP)[1]), maxBig = Number(/static final int MAX_LINE = (\d+), MAX_BIG = (\d+);/.exec(STRIP)[2]);
  const longest = stripLine({ sales: 1000, early: 1000, col: 1000, rec: 1000 });
  assert.ok(longest.length <= maxLine, 'the longest first line the server can write (' + longest.length + ') fits the app\'s line (' + maxLine + ')');
  assert.ok(STRIP_TEXT.length <= maxLine, 'the second line fits');
  for (const big of [STRIP_BIG_ALL, STRIP_BIG_OWN]) assert.ok(big.length <= maxBig, 'the opened text fits');
  for (const words of [longest, STRIP_TEXT, STRIP_BIG_ALL, STRIP_BIG_OWN]) assert.ok(!/[\n\r\t]|\s{2}/.test(words) && words === words.trim(), 'and the app\'s cleaning leaves the server\'s words as they are: ' + words);
  // the bar never says what the service is for: "we can't have notification on handset that we are reporting device location" (the owner); the strip's words come from the server, so they are held to it here
  for (const words of [longest, STRIP_TEXT, STRIP_BIG_ALL, STRIP_BIG_OWN]) assert.ok(!/location|mahali|ripoti|track/i.test(words), 'no word of location in what the server puts on the bar: ' + words);
});

test('THE HELPER IS TAUGHT IN THE SAME COMMIT, FOR EVERYBODY (the phone is where the line is, so the phone is where people ask), AND SAYS WHAT THE BAR SAYS', async () => {
  const { CARDS, cardAllowed, pickCards } = await import('../api/_lib/claudian-cards.js');
  const { FAQ, faqAllowed } = await import('../api/_lib/claudian-faq.js');
  const { faqMatch } = await import('../api/_lib/claudian-match.js');
  const card = CARDS.find(c => c.id === 'calls-notification-bar'), entry = FAQ.find(e => e.id === 'month-strip-bar');
  assert.ok(card && entry, 'a knowledge card and a ready answer (the standing order of 1 Dec: a change staff will see teaches the helper in the same commit)');
  const PEOPLE = {
    'the admin': { source: 'portal', allTabs: true, tabs: [], leader: false }, 'a holder of the Dashboard': { source: 'portal', allTabs: false, tabs: ['dashboard'], leader: false },
    'a clerk without it': { source: 'portal', allTabs: false, tabs: ['upload'], leader: false }, 'a leader on a phone': { source: 'call', allTabs: false, tabs: [], leader: true },
    'an officer on a phone': { source: 'call', allTabs: false, tabs: [], leader: false },
  };
  for (const [who, s] of Object.entries(PEOPLE)) { assert.ok(faqAllowed(entry, s), who + ' is offered the ready answer'); assert.ok(cardAllowed(card, s), who + ' may be sent the card'); }
  // the words are the bar's own: the four labels as the server writes the first line, the plain line as the app writes it, the pace, the dash
  const labels = stripLine({ sales: 1, early: 2, col: 3, rec: null }).split(' \u00B7 ').map(part => part.split(' ')[0]);
  assert.deepEqual(labels, ['Sales', 'ECol', 'Col', 'Rec'], 'the first line\'s four labels, in the owner\'s order');
  const plain = /private static final String PLAIN_TEXT = "([^"]+)";/.exec(SERVICE)[1], plainSw = plain.split(' / ')[0];
  assert.equal(plainSw, 'Inasasisha data');
  for (const [name, words] of [['the card', card.text], ['the Swahili answer', entry.sw.a], ['the English answer', entry.en.a]]) {
    for (const l of labels) assert.ok(new RegExp('(^|[^A-Za-z])' + l + '([^A-Za-z]|$)').test(words), name + ' names ' + l);
    assert.ok(words.includes(plainSw), name + ' says the plain line the way the bar writes it');
    assert.ok(!/\d/.test(words), name + ' states no figure at all (a ready answer and a card are rules, never anybody\'s numbers)');
  }
  assert.ok(entry.en.a.includes(plain), 'the English answer gives the whole plain line');
  assert.equal(Number(/const STRIP_AGAIN_S = (\d+),/.exec(CORE)[1]), 1800, 'the server\'s pace is half an hour');
  assert.match(card.text, /half-hourly/); assert.match(entry.en.a, /about every half hour/); assert.match(entry.sw.a, /kila nusu saa/);
  assert.ok(stripLine({ sales: null, early: 1, col: 1, rec: 1 }).startsWith('Sales \u2014'), 'what is not measured is a dash');
  assert.match(card.text, /a dash: not measured yet/); assert.match(entry.en.a, /a dash means not measured yet/); assert.match(entry.sw.a, /kistari maana yake bado hakijapimwa/);
  // who is shown the figures: the screens that open the function at the portal's door; the answers say the Dashboard, the card (it reaches a phone) names no screen
  const gate = /\n  monthStrip: \[([^\]]*)\],/.exec(CORE);
  assert.ok(gate && /'dashboard'/.test(gate[1]), 'the Dashboard opens the strip');
  assert.match(entry.en.a, /with the Dashboard/); assert.match(entry.sw.a, /mwenye Dashibodi/);
  assert.ok(!/Dashboard|Presentation|Settings/.test(card.text), 'the card is sent to every officer, so it names no screen a phone does not show');
  assert.match(card.text, /not HOPE Calls' top bar/, 'and it says which bar it is NOT: the top bar inside HOPE Calls shows percentages too');
  // asked the way people ask, by every kind of person: the ready answer answers and the card is sent
  for (const q of ['asilimia zilizo kwenye upau wa arifa wa simu ni nini', 'what are the percentages in my phone\'s notification bar', 'kwa nini arifa yangu inasema inasasisha data tu', 'what is ecol in the notification',
    'mstari wa hope pmo kwenye upau wa arifa wa simu unaonyesha nini', 'what does the hope pmo line in the phone\'s notification bar show']) {
    for (const [who, s] of Object.entries(PEOPLE)) {
      const m = faqMatch(s, q);
      assert.equal(m.best && m.best.id, 'month-strip-bar', who + ' asks "' + q + '"');
      assert.ok(pickCards(s, q).some(c => c.id === 'calls-notification-bar'), who + ' is sent the card for "' + q + '"');
    }
  }
  // and what is NOT this line is not taken by it: an alert that does not arrive, the bell, the top bar inside HOPE Calls, figures that are not updated
  for (const q of ['sipati arifa ya imprest kwenye simu yangu', 'notification ya imprest haiji', 'why do i not get imprest notifications on my phone', 'kengele ya arifa inaonyesha nini', 'what does the notification bell show',
    'col leo kwenye upau wa juu ni nini', 'what do the percentages on the top bar mean', 'takwimu zangu hazijasasishwa kwa nini', 'why is my data not updated', 'do i get a notification when a customer pays']) {
    for (const [who, s] of Object.entries(PEOPLE)) {
      const m = faqMatch(s, q);
      assert.notEqual(m.best && m.best.id, 'month-strip-bar', who + ' asks "' + q + '": not answered with the bar\'s line');
      assert.ok(!pickCards(s, q).some(c => c.id === 'calls-notification-bar'), who + ' is not sent the bar\'s card for "' + q + '"');
    }
  }
});

test('THE VERSION WENT UP, AND THE KEPT CHECK OF THE APP\'S JAVA IS THERE: merging this hands app 20 to every handset', async () => {
  const v = JSON.parse(await read('app-version.json'));
  assert.ok(v.versionCode >= 20, 'versionCode ' + v.versionCode);
  assert.match(String(v.versionName), /^\d+\.\d+\.\d+$/);
  if (v.versionCode === 20) {
    assert.equal(v.versionName, '1.11.0');
    assert.match(v.notes, /upau wa arifa.* \/ .*notification bar/, 'the release note says what changed, in both languages');
    for (const w of ['Sales', 'ECol', 'Col', 'Rec']) assert.ok(v.notes.includes(w), 'and names ' + w);
  }
  assert.equal(v.apkUrl, 'https://github.com/samaritantechs/hope-pmo-v2/releases/download/hope-calls-apk/HOPE-Calls.apk');
  // the build reads the version from that one file
  assert.match(await read('android/app/build.gradle'), /versionCode appVersion\.versionCode\s+versionName appVersion\.versionName/);
  // the kept check: the cases, the runner and the stand-ins the whole-app compile needs
  const cases = await read('tools/android-checks/MonthStripCheck.java');
  assert.ok((cases.match(/\bcheck\("/g) || []).length >= 30, 'the cases of the rules are written down');
  assert.match(cases, /MonthStrip\.after\(/); assert.match(cases, /MonthStrip\.nextDelayMs\(/); assert.match(cases, /\.shows\(/);
  const runner = await read('tools/android-checks/month-strip.mjs');
  assert.match(runner, /com\.samaritantechs\.hopecalls\.MonthStripCheck/);
  assert.match(runner, /a copy with one call misspelt does NOT compile/);
  const stubs = [];
  const walk = async d => { for (const e of await readdir(new URL('../' + d, import.meta.url), { withFileTypes: true })) { if (e.isDirectory()) await walk(d + e.name + '/'); else stubs.push(d + e.name); } };
  await walk('tools/android-checks/stubs/');
  for (const f of ['androidx/core/app/NotificationCompat.java', 'androidx/core/content/ContextCompat.java', 'androidx/core/content/FileProvider.java']) {
    assert.ok(stubs.some(s => s.endsWith(f)), 'the stand-in for ' + f);
  }
  // every androidx class the app imports has a stand-in, so the whole-app compile stays possible
  const files = (await readdir(new URL('../' + JAVA, import.meta.url))).filter(f => f.endsWith('.java'));
  const imports = new Set();
  for (const f of files) for (const m of (await read(JAVA + f)).matchAll(/^import (androidx\.[A-Za-z0-9_.]+);/gm)) imports.add(m[1]);
  for (const imp of imports) assert.ok(stubs.some(s => s.endsWith(imp.replace(/\./g, '/') + '.java')), 'a stand-in for ' + imp + ' (add one under tools/android-checks/stubs when the app imports a new androidx class)');
});
