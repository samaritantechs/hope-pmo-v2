/* CLAUDIAN-PMO KNOWS THE ADD-STAFF FORM'S NEW WAY (handbook Part 249; the standing order A056: a change that staff will see teaches the helper in the same commit).
   The form of HR staff data takes a team OR a zone, and a team brings its zone ("Adding staff and choosing team should autofill zone - ... one of them must be compulsory and not
   strictly which so a staff can be added with zone without team", the owner, 19 Dec). The card hr-staff-register says it, is sent only to a person who holds the HR staff tab, and is
   found by the way people ask. What the card says is held to the code it describes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const K = await import('../api/_lib/claudian-cards.js');
const HR = { source: 'portal', allTabs: false, tabs: ['advstaff'], leader: false };
const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
const OTHER_SCREEN = { source: 'portal', allTabs: false, tabs: ['dashboard'], leader: false };
const PHONE = { source: 'call', allTabs: false, tabs: [], leader: false };
const card = K.CARDS.find(c => c.id === 'hr-staff-register');
const ids = (who, q) => K.pickCards(who, q).map(c => c.id);
const NEW_KEYS = ['zone_inajazwa', 'zone_fills', 'zone_fill', 'timu_zone', 'fill_the_zone', 'autofill', 'zone_bila_timu'];

test('the card says a team or a zone is enough and that the team fills the zone, and keeps what it said before', () => {
  assert.ok(card, 'the card exists');
  assert.ok(card.text.length <= K.MAX_CARD_CHARS, 'inside the ceiling: ' + card.text.length);
  assert.ok(/Add by team \(its zone fills in\) or by zone; one is enough\./.test(card.text), 'the new rule, in the owner\'s sense: a team or a zone, and one is enough');
  // what it said before is still there: the reader of the register, the scope, who may change it, the read-only list, inactive staff, the ID.
  // (The register's readers were "the request name lists and the Advance report" until 26 Dec 2026: staff are no longer sent a list of names on a request screen, they
  // are recognised by their Staff ID off this same register, so the card says "the request screens": handbook Part 332.)
  for (const part of [/the register the request screens and the Advance report read/, /your zones/, /Settings value/, /read-only list/, /Inactive/, /keep history/, /An ID is made/]) assert.ok(part.test(card.text), 'still says ' + part);
  assert.equal(/name lists/.test(card.text), false, 'and no longer speaks of lists of names on the request screens');
  assert.deepEqual(card.tabs, ['advstaff'], 'for the people who hold the HR staff tab, and nobody else');
});

test('the card is found by the way people ask, by the people who hold the HR staff tab', () => {
  const asked = [
    'nikiongeza staff mpya nikichagua timu zone inajazwa yenyewe au naandika',
    'when I add a staff and choose a team does the zone fill in',
    'naweza kuongeza staff kwa zone bila timu',
    'zone inajazwa yenyewe nikichagua timu kwenye staff data',
    'does the team fill the zone when I add a new staff in HR staff data',
    'is there an autofill of the zone when I choose a team for a new staff',
  ];
  for (const q of asked) {
    assert.ok(ids(HR, q).includes('hr-staff-register'), 'an HR person asking "' + q + '" is sent the card: ' + ids(HR, q).join());
    assert.ok(ids(ADMIN, q).includes('hr-staff-register'), 'so is an admin: ' + ids(ADMIN, q).join());
    // PRIVACY AS MECHANISM: a person who does not hold the screen, and a phone, are never sent it
    assert.ok(!ids(OTHER_SCREEN, q).includes('hr-staff-register'), 'a person with another screen is not sent it: "' + q + '"');
    assert.ok(!ids(PHONE, q).includes('hr-staff-register'), 'a phone is not sent it: "' + q + '"');
  }
});

test('the new keys are phrases or words only this card has, and no other card holds one (a key is a trigger)', () => {
  for (const k of NEW_KEYS) {
    assert.ok(card.keys.includes(k), k + ' is a key of the card');
    assert.deepEqual(K.CARDS.filter(c => c.id !== card.id && c.keys.includes(k)).map(c => c.id), [], k + ' is held by no other card');
  }
  assert.ok(card.keys.length <= 24, 'inside the ceiling of keys: ' + card.keys.length);
  // none of them is a lone ordinary word of the work: the only single-word one is the form's own name for the thing
  assert.deepEqual(NEW_KEYS.filter(k => !k.includes('_')), ['autofill'], 'a phrase each, but the one word nobody else uses');
});

test('what the card says is what the form and the server do', () => {
  const adv = fs.readFileSync(path.join(ROOT, 'public', 'mod', 'advance.js'), 'utf8');
  const core = fs.readFileSync(path.join(ROOT, 'api', '_lib', 'portal-core.js'), 'utf8');
  // "its zone fills in": the form's Team box fills the Zone box from the team's own zone
  assert.ok(/\$\('#asTeam'\)\.oninput = function\(\)\{/.test(adv) && /if \(t\.zone\) \$\('#asZone'\)\.value = t\.zone;/.test(adv), 'choosing a team fills the zone');
  // "or by zone; one is enough": the page and the server both refuse only when BOTH are empty
  assert.ok(/if \(!\$\('#asZone'\)\.value\.trim\(\) && !\$\('#asTeam'\)\.value\.trim\(\)\)/.test(adv), 'the page asks for one of the two');
  assert.ok(/const zone = advUpper_\(p\.zone\) \|\| \(team && team\.zone\) \|\| null;/.test(core) && /if \(!zone\) throw badRequest\(/.test(core), 'the server takes the zone typed, else the team\'s, and refuses only with neither');
  // "An ID is made" and "Inactive people leave request lists": untouched by this change, still the register's own words
  assert.ok(/advNextId_\(all, name, nowMs\)/.test(core), 'a new staff still gets an ID made');
});
