/* CLAUDIAN-PMO KNOWS THAT A GMO'S CODE GIVES THE GMO'S ZONE TO THEIR HR RECORD (handbook Part 250; the standing order A056: a change that staff will see teaches the helper in
   the same commit). Saving an access code whose role is GMO now also sets the zone of the HR record the code is linked to, from the teams it holds ("Filling GMO in access codes
   should automatically fill that/those team's zone from teams and staff table to their zone column in database too", the owner, 19 Dec). The card admin-access-codes says it, is
   sent only to a person who holds User management (and an admin), and is found by the way people ask. What the card says is held to the code it describes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const K = await import('../api/_lib/claudian-cards.js');
const UM = { source: 'portal', allTabs: false, tabs: ['usermgmt'], leader: false };
const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
const OTHER_SCREEN = { source: 'portal', allTabs: false, tabs: ['dashboard'], leader: false };
const PHONE = { source: 'call', allTabs: false, tabs: [], leader: false };
const card = K.CARDS.find(c => c.id === 'admin-access-codes');
const ids = (who, q) => K.pickCards(who, q).map(c => c.id);
const NEW_KEYS = ['code_ya_gmo', 'msimbo_wa_gmo', 'gmo_code'];

test('the card says what a GMO\'s code now does to the HR record, and keeps what it said before', () => {
  assert.ok(card, 'the card exists');
  assert.ok(card.text.length <= K.MAX_CARD_CHARS, 'inside the ceiling: ' + card.text.length);
  assert.ok(/A GMO's code also sets its linked HR record's zone from its teams \(one zone; else the toast says why\)\./.test(card.text), 'the new rule: linked record, from its teams, one zone, the toast says why');
  for (const part of [/Misimbo ya kuingia/, /2\+ letters pick name and role from HR data/, /ALL or blank teams opens every team, not as leader/, /cannot rename or delete your own code/, /\(6\+ letters or digits\)/]) {
    assert.ok(part.test(card.text), 'still says ' + part);
  }
  assert.deepEqual(card.tabs, ['usermgmt'], 'for the people who hold User management (an admin holds all), and nobody else');
});

test('the card is found by the way people ask, by the people who hold User management', () => {
  const asked = [
    'nikisave code ya GMO zone ya rekodi yake kwenye HR inawekwa yenyewe',
    "When I save a GMO's access code does their HR zone fill in by itself?",
    'msimbo wa GMO ukihifadhiwa zone ya HR inajazwa',
    'does the GMO code set the zone in HR staff data',
  ];
  for (const q of asked) {
    assert.ok(ids(UM, q).includes('admin-access-codes'), 'a User management person asking "' + q + '" is sent the card: ' + ids(UM, q).join());
    assert.ok(ids(ADMIN, q).includes('admin-access-codes'), 'so is an admin: ' + ids(ADMIN, q).join());
    // PRIVACY AS MECHANISM: a person who does not hold the screen, and a phone, are never sent it
    assert.ok(!ids(OTHER_SCREEN, q).includes('admin-access-codes'), 'a person with another screen is not sent it: "' + q + '"');
    assert.ok(!ids(PHONE, q).includes('admin-access-codes'), 'a phone is not sent it: "' + q + '"');
  }
});

test('the new keys are phrases only this card has, and the card still has room in its ceiling of keys', () => {
  for (const k of NEW_KEYS) {
    assert.ok(card.keys.includes(k), k + ' is a key of the card');
    assert.deepEqual(K.CARDS.filter(c => c.id !== card.id && c.keys.includes(k)).map(c => c.id), [], k + ' is held by no other card');
    assert.ok(k.includes('_'), k + ' is a phrase of words that stand next to each other, never one ordinary word');
  }
  assert.ok(card.keys.length <= 24, 'inside the ceiling of keys: ' + card.keys.length);
});

test('what the card says is what the save does', () => {
  const core = fs.readFileSync(path.join(ROOT, 'api', '_lib', 'portal-core.js'), 'utf8');
  const fn = core.slice(core.indexOf('async function registryZoneFromCode_('), core.indexOf('/* =======================================================================================\n   THE WHOLE OF THE SHEET'));
  assert.ok(fn.length > 500, 'the function was found');
  assert.ok(/roleColumnOf\(role\) !== 'gmo'\) return null/.test(fn), '"A GMO\'s code": only a GMO\'s');
  assert.ok(/staffId/.test(fn) && /\.eq\('id', id\)/.test(fn), '"its linked HR record": the record the code is linked to, by its staff ID');
  assert.ok(/zones\.length !== 1/.test(fn), '"one zone; else ...": several zones writes nothing');
  assert.ok(/const no = \(why, note, warn = true\) => \(\{ ok: false, why, note, warn \}\);/.test(fn), '"the toast says why": every skip is made by one function that carries its words');
  // and the toast is the one the page draws for the save of a code
  const admin = fs.readFileSync(path.join(ROOT, 'public', 'mod', 'admin.js'), 'utf8');
  assert.ok(/registryTold_\(r && r\.registry\)/.test(admin), 'the toast carries the zone line');
});
