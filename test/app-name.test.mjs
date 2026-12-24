// The phone lists the app under its Android label (android/app/src/main/res/values/strings.xml: HOPE LOAN since 26 November 2026), while inside it the pages still call it HOPE Calls.
// Every instruction that walks a person through Android's OWN screens (Settings, Apps, Battery, the switch itself) must use the listed name, or the person looks for an app that is not there.
// The owner's phone, 24 December 2026 (handbook Part 320): Android refused the switch for "HOPE LOAN", and our notice said to look for "HOPE Calls".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARDS } from '../api/_lib/claudian-cards-data.js';
import { FAQ } from '../api/_lib/claudian-faq.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NAME = read('android/app/src/main/res/values/strings.xml').match(/<string name="app_name">([^<]+)<\/string>/)[1];
// a step through the phone's own screens: "Settings -> ...", "Apps -> ...", "washa/switch <app>", "in the phone settings"
const WALK = /(Settings\)?|Apps|Battery)\s*(&rarr;|\\u2192)|washa HOPE|switch HOPE|mipangilio ya simu/;
const COMMENT = /^\s*(\/\/|\*|\/\*|<!--)/;

test('THE PHONE\'S OWN SCREENS LIST THE APP UNDER ITS ANDROID LABEL, AND EVERY STEP THROUGH THEM SAYS SO', () => {
  for (const file of ['public/call.html', 'public/mod/advance.js']) {
    const steps = read(file).split('\n').filter(l => WALK.test(l) && !COMMENT.test(l));
    assert.ok(steps.length, file + ' walks somebody through the phone somewhere');
    for (const l of steps) assert.ok(!/HOPE Calls/.test(l), file + ': a step through Android names the app otherwise: ' + l.trim().slice(0, 140));
    assert.ok(steps.some(l => l.includes(NAME)), file + ' names it as the phone does');
  }
  assert.equal((read('public/call.html').match(new RegExp('fungua Settings[^\\n]*' + NAME + '|Settings \\\\u2192 Battery[^\\n]*' + NAME, 'g')) || []).length, 5, 'the five phone makers\' battery steps');
});

test('AND SO DO THE HELPER\'S CARDS AND READY ANSWERS', () => {
  const texts = [...CARDS.map(c => [c.id, c.text]), ...FAQ.flatMap(e => [[e.id + ' sw', e.sw.a], [e.id + ' en', e.en.a]])];
  const steps = texts.filter(([, t]) => /restricted settings|switch HOPE|washa HOPE|Apps, HOPE/i.test(t));
  assert.ok(steps.length >= 4, 'the card and the answers about allowing auto updates');
  for (const [id, t] of steps) {
    assert.ok(t.includes(NAME), id + ' names the app as the phone does');
    assert.ok(!/(switch|washa) HOPE Calls|Apps, HOPE Calls/.test(t), id + ' sends nobody to look for another name');
  }
});
