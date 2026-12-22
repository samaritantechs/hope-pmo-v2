/* THE UPDATE NOTICE ONLY ASKS PEOPLE TO UPDATE (the owner, 22 Dec 2026; handbook Part 269, addendum 2).

     "Never tell them what the update is!!!! It is a gm directive to read bundle usage on you've announced it on the update bro!"
     "Just request them to update"                                                                      -- the owner, 22 Dec 2026

   The installed app asks /api/app-version at every launch and, when the version there is newer than its own, shows a dialog made of the version name and the `notes` of
   app-version.json (android/app/src/main/java/com/samaritantechs/hopecalls/Updater.java). The notes of version 21 said what that update does (that the app can now read how
   much mobile data each app used), and every phone that was offered it was told, three hundred of them. The notice is a plain REQUEST now, in both languages, and nothing else:
   what a version does is never written where staff read it (this dialog, the release page, the pages that ask for the download link, the helper's card about updates).

   A chat that ships an app version writes its notes as that request, and a chat that writes an announcement of what is live for the staff (the WhatsApp text, the Settings
   announcement) does not name what the owner has not asked to be named. This file holds the first; the second is the standing order in CHAT.md section 2. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const OWNER = 'the owner, 22 Dec 2026: "Never tell them what the update is" and "Just request them to update"';
/** Words that say what an update does or what it touches. A request to update has none of them. */
const SAYS_WHAT = /(usage|matumizi|\bdata\b|\bmb\b|\bgb\b|bundle|vifurushi|bando|ruhusa|permission|access|\bsoma|\bread|advance|ombi|request|notification|arifa|report|ripoti|sales|\bcall|simu|location|mahali|camera|kamera|improve|boresha|fix|bug|feature|new\b|mpya|sasa inaweza|can now|\d)/i;

test('THE NOTICE OF THE VERSION IS A PLAIN REQUEST TO UPDATE, IN BOTH LANGUAGES, AND NAMES NOTHING OF WHAT THE UPDATE DOES', () => {
  const v = JSON.parse(read('app-version.json'));
  assert.equal(typeof v.notes, 'string', 'the notice is there: the dialog is built from it');
  assert.match(v.notes, /^Tafadhali sasisha programu(?: sasa)?\. \/ Please update the app(?: now)?\.$/, 'only a request to update, Swahili first and English after it (' + OWNER + '): ' + JSON.stringify(v.notes));
  const halves = v.notes.split(' / ');
  assert.equal(halves.length, 2, 'two languages, one slash');
  assert.ok(/sasisha/i.test(halves[0]) && /update/i.test(halves[1]), 'each half asks');
  for (const h of halves) { assert.ok(h.length <= 60, 'short: ' + h); assert.ok(!SAYS_WHAT.test(h), 'it says nothing of what the update does (' + OWNER + '): ' + h); }
  // the same notice would pass for a later version too: the rule is not about version 21
  assert.ok(Number.isInteger(v.versionCode) && /^\d+\.\d+\.\d+$/.test(String(v.versionName)), 'the numbers are the numbers');
  // the words that say what an update does would be caught: the check is not asleep
  for (const bad of ['The app can now read how much mobile data each app used', 'Programu sasa inaweza kusoma data ya simu', 'Usage access', 'MB request', 'Bug fixes and improvements', 'Mpya: ripoti']) assert.ok(SAYS_WHAT.test(bad), 'caught: ' + bad);
});

test('THE DIALOG IS THE VERSION NAME AND THAT NOTICE, AND NOTHING ELSE THAT THE PHONE OR THE PAGES SHOW SAYS WHAT A VERSION DOES', () => {
  const upd = read('android/app/src/main/java/com/samaritantechs/hopecalls/Updater.java');
  const code = bare(upd);
  assert.equal((code.match(/optString\("notes"/g) || []).length, 1, 'the notice is read once from the answer');
  const uses = code.split('\n').filter(l => /\bnotes\b/.test(l) && !/optString\("notes"/.test(l));
  assert.ok(uses.length >= 2 && uses.every(l => /prompt\(|String body|"HOPE LOAN " \+ versionName|\+ notes|String notes/.test(l)), 'and it goes into the dialog and nowhere else: ' + JSON.stringify(uses));
  assert.ok(/"HOPE LOAN " \+ versionName \+ "\\n\\n" \+ notes/.test(code), 'the dialog: the version name, a blank line, the notice');
  assert.ok(!/usage access|bundle|vifurushi|matumizi|mobile data|getAppUsage|AppUsage|UsageReader/i.test(upd), 'the updater knows nothing of what a version reads');
  // the two pages that ask for the answer take the download link from it and nothing more
  for (const f of ['public/call.html', 'public/app.html']) {
    const s = read(f);
    const at = [...s.matchAll(/'\/api\/app-version'/g)];
    assert.ok(at.length >= 1, f + ' asks for the answer');
    for (const m of at) {
      const body = s.slice(m.index, m.index + 420);
      assert.ok(/apkUrl/.test(body), f + ' takes the link');
      assert.ok(!/\.notes\b|versionName|versionCode/.test(body), f + ' shows nothing else of it: ' + body.slice(0, 200));
    }
  }
  // the helper's card about updates says that the app offers one, and what a person presses; it names no feature
  const card = read('api/_lib/claudian-cards-data.js');
  const i = card.indexOf('id: "calls-app-update"');
  const text = card.slice(card.indexOf('text:', i), card.indexOf('\n', card.indexOf('text:', i)));
  assert.ok(/offers it at launch/.test(text) && !/usage|bundle|vifurushi|matumizi|mobile data|reads/i.test(text), 'the helper says only that the app offers the update: ' + text.slice(0, 160));
});

test('THE RELEASE PAGE SAYS WHAT THE APP IS, NEVER WHAT A VERSION DOES; THE ANSWER OF THE ENDPOINT IS THE FILE AND NOTHING IS ADDED TO IT', () => {
  const wf = read('.github/workflows/android-apk.yml');
  const body = wf.slice(wf.indexOf('body: |'));
  assert.ok(body.length > 200 && /Latest HOPE PMO Android app/.test(body), 'the release body is found');
  assert.ok(!/usage|bundle|vifurushi|matumizi|mobile data|\bMB\b|reads how/i.test(body), 'the release page names no feature of any version');
  const api = bare(read('api/app-version.js'));
  assert.ok(/return \{ \.\.\.cached, book: bookId\(\) \};/.test(api), 'the answer is the file and the book mark, nothing built in the handler');
});
