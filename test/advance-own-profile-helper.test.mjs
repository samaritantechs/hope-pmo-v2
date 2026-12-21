/* CLAUDIAN-PMO KNOWS THAT THE ADVANCE REQUEST SCREEN RECOGNISES YOU (handbook Part 255; the standing order A056: a change that staff will see teaches the helper in the same commit).
   "Advance page must show user data on top when requesting since they are in their own profile already and even rows of their own past advances" (the owner, 19 Dec 2026).
   The card hr-request-own-profile says it, is sent only to a person who holds the Advance request screen, and is found by the way people ask; the ready answer (the path with the AI
   off) and the one-line note of the screen say the same. What they say is held to the code they describe: a card the helper trusts and that is wrong costs somebody a decision. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const K = await import('../api/_lib/claudian-cards.js');
const { FAQ } = await import('../api/_lib/claudian-faq.js');
const { TAB_NOTES } = await import('../api/_lib/claudian-knowledge.js');
const ASKER = { source: 'portal', allTabs: false, tabs: ['advreq'], leader: false };
const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
const OTHER_SCREEN = { source: 'portal', allTabs: false, tabs: ['dashboard'], leader: false };
const PHONE = { source: 'call', allTabs: false, tabs: [], leader: false };
const card = K.CARDS.find(c => c.id === 'hr-request-own-profile');
const ids = (who, q) => K.pickCards(who, q).map(c => c.id);

test('the card says who is recognised and how, what is then on top, and that a person who is not recognised picks a name and is told why', () => {
  assert.ok(card, 'the card exists');
  assert.ok(card.text.length <= 340, 'a card of 340 characters or less always fits as the third behind two older cards of 380 (the cap is 1,100): ' + card.text.length);
  for (const part of [
    /knows who you are when the system can prove it/,
    /a phone HOPE Calls registered with your staff ID/,
    /your own access code linked to your HR record/,
    /type your Staff ID on the Dashboard card 'Staff ID yangu'/,
    /Then you pick no name/,
    /your details, bank, last four account digits and past requests are on screen/,
  ]) assert.ok(part.test(card.text), 'says ' + part);
  assert.deepEqual(card.tabs, ['advreq'], 'for the people who hold the Advance request screen, and nobody else');
  assert.equal(card.where, 'web', 'the portal\'s screen: no phone is sent it');
  assert.ok(!/\b\d{6,}\b/.test(card.text), 'no number of anybody\'s is in a card');
});

test('the card is found by the way people ask, by the people who hold the screen, and by nobody else', () => {
  const asked = [
    'the advance page says my sign-in code is not linked to my HR record',
    'Staff ID yangu niiweke wapi ili advance ijue mimi ni nani',
    'naona akaunti yangu ya benki imeandikwa nne za mwisho tu kwa nini',
    'maombi yangu ya advance ya zamani naweza kuyaona wapi',
    'ombi la advance linaniambia hakuna akaunti kwenye rejista ya HR nifanyeje',
    'mfumo haunitambui kwenye advance naona orodha ya majina ya kuchagua',
    'nimeingia kwa msimbo wangu naona orodha ya kuchagua jina la advance nifanyeje nitambuliwe',
    'kwa nini kwenye omba advance sichagui jina langu tena',
  ];
  for (const q of asked) {
    assert.ok(ids(ASKER, q).includes(card.id), 'a person who holds the screen asking "' + q + '" is sent the card: ' + ids(ASKER, q).join());
    assert.ok(ids(ADMIN, q).includes(card.id), 'so is an admin: ' + ids(ADMIN, q).join());
    // PRIVACY AS MECHANISM: a person who does not hold the screen, and a phone, are never sent it
    assert.ok(!ids(OTHER_SCREEN, q).includes(card.id), 'a person with another screen is not sent it: "' + q + '"');
    assert.ok(!ids(PHONE, q).includes(card.id), 'a phone is not sent it: "' + q + '"');
  }
});

test('its keys are rare words and phrases only this card has (a key is a trigger), and the questions of other cards do not bring it', () => {
  assert.ok(card.keys.length <= 24, 'inside the ceiling of keys: ' + card.keys.length);
  const shared = card.keys.filter(k => K.CARDS.some(c => c.id !== card.id && c.keys.includes(k)));
  assert.deepEqual(shared, [], 'every key of the card is its own: none is shared with another card');
  // a lone word is a stem that touches any word holding it: "tambuli" sat inside "utambulisho" (identification) and "yanatambuliwa" (are recognised: the abnormal payments' question), "automatically" in a question about ticking a box
  assert.deepEqual(card.keys.filter(k => !k.includes('_')), ['recognised', 'nitambu', 'sijatambu', 'hujatambu', 'sichagui', 'unganishwa'],
    'the only single words are the rare ones: the other keys are phrases');
  for (const bad of ['tambuli', 'tambui', 'automatically', 'kiotomatiki', 'recognize', 'chagua']) assert.ok(!card.keys.includes(bad), bad + ' is too loose to be a key of this card');
  for (const q of [
    'staff mpya akiongezwa namba ya utambulisho ID inatengenezwa yenyewe',
    'does ticking death automatically put someone on the direct list',
    'malipo yasiyo ya kawaida yanatambuliwa vipi na mfumo?',
    'jina langu halionekani kwenye orodha ya advance',
    'naombaje likizo',
    'how do I approve advance requests',
    'what does the advance report show about accounts',
    'viwango vya advance vinabadilishwaje',
  ]) {
    assert.ok(!ids(ADMIN, q).includes(card.id), 'a question about something else does not bring it: "' + q + '"');
    assert.ok(!ids(ASKER, q).includes(card.id), 'nor for a holder of the screen: "' + q + '"');
  }
  // and the screen's own older cards keep their own questions: the new card never takes the first place of "my name is not on the list"
  assert.equal(ids(ASKER, 'jina langu halionekani kwenye orodha ya advance')[0], 'hr-request-name-missing');
});

test('what the card, the ready answer and the screen\'s note say is what the screen and the server do', () => {
  const adv = rd('public/mod/advance.js'), app = rd('public/app.html'), core = rd('api/_lib/portal-core.js');
  // the two proofs: a handset HOPE Calls registered by staff ID (advDeviceIdentity_), and a personal access code linked to an HR record (access_codes.staff_id)
  assert.ok(/async function advDeviceIdentity_\(db, dev\)/.test(core) && /from\('call_users'\)/.test(core), 'the device proof exists');
  assert.ok(/async function advLinkedIdentity_\(db, user\)/.test(core) && /from\('access_codes'\)\s*\.select\('staff_id'\)/.test(core), 'the link proof reads access_codes.staff_id');
  // who is never resolved: an admin, customer service, a view-only code and a lost phone (so the card does not promise it to them)
  assert.ok(/!user\.teamCode && !admin && !cs && !user\.readOnly && !user\.lost/.test(core), 'a personal code that is not an admin, customer service, view-only or lost');
  // "the last four digits of the account": the server sends accountLast4 and never the whole number; the page draws it as four digits after asterisks
  assert.ok(/accountLast4: real && digits \? digits\.slice\(-4\) : null/.test(core), 'the server sends the last four digits');
  assert.ok(/'\*\*\*\* ' \+ esc\(m\.accountLast4 \|\| ''\)/.test(adv), 'the page draws four asterisks and the last four digits');
  // "your details, bank ...": the rows of the block on top
  for (const label of ['Jina lako / Your name', 'Staff ID', 'Wadhifa / Role', 'Zone', 'Benki / Bank', 'Akaunti / Account']) assert.ok(adv.includes('<span>' + label + '</span>'), 'the block on top has the row ' + label);
  // "your own past requests ... on screen": the page's table is the person's own rows, without the zone's history
  assert.ok(/if \(d\.mine\)\{\s*S\.rows = d\.myHistory \|\| \[\];/.test(adv), 'the table is the person\'s own');
  // "type your Staff ID on the Dashboard card 'Staff ID yangu'": the card exists with that name
  assert.ok(/Staff ID yangu \/ My Staff ID<\/div>/.test(app), 'the Dashboard card has that name');
  assert.ok(adv.includes('"Staff ID yangu / My Staff ID" card on the Dashboard'), 'and the screen\'s hint names it the same way');
  // the ready answer (the AI off) says the same in both languages, and keeps its amounts placeholder
  const e = FAQ.find(x => x.id === 'advance-ask');
  assert.ok(e && e.sw.a.includes('{advAmountsMineSw}') && e.en.a.includes('{advAmountsMineEn}'), 'the ready answer keeps the role\'s amounts');
  assert.ok(/HOPE Calls/.test(e.sw.a) && /tarakimu nne za mwisho/.test(e.sw.a) && /maombi yako ya zamani/.test(e.sw.a), 'in Swahili');
  assert.ok(/HOPE Calls/.test(e.en.a) && /last four digits/.test(e.en.a) && /past requests/.test(e.en.a), 'in English');
  // the one-line note of the screen the model always has
  assert.ok(/knows who you are/.test(TAB_NOTES.advreq[1]) && /else pick your name/.test(TAB_NOTES.advreq[1]) && TAB_NOTES.advreq[1].length <= 260, 'the note says it, inside its limit');
});
