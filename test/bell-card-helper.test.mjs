/* THE HELPER KNOWS WHAT A TAP ON A NOTIFICATION DOES (handbook Part 194; the standing order of 1 Dec, ledger A056: a change staff will see teaches Claudian-PMO in the same commit).

     "Clicking a notification should open customer card" -- the owner, 2 Dec 2026

   A knowledge card (what the AI is sent when it answers a typed question) and a ready answer (what a tap on the question, or a typed question with the AI off, gives) say it, for EVERYBODY: the bell is on both
   pages, and the phone is where most people ask. What is held here:

     - the card and the ready answer exist and are allowed for every kind of person (the admin, a holder of a screen, a clerk, a leader on a phone, an officer on a phone);
     - what they say is what the pages do: an item that names a customer has a small arrow and is tapped, an item with no arrow is only read, the three kinds of item the bell holds, and the card
       that opens (arrears, status, history, the follow-up form); and neither states a figure;
     - asked the way people ask, in both languages, by every kind of person: the ready answer answers and the card is sent;
     - what is NOT this is not taken by it: the line in the phone's notification bar, an alert that does not arrive, the dashboard's arrows, a tap on a customer in a list.

   The questions were written by the author of the keys, not by strangers: they say the entry answers the ways a person plainly asks (the corpus floors in claudian-faq-match.test.mjs and
   claudian-cards-retrieval.test.mjs say how strangers are served). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { CARDS, cardAllowed, pickCards } = await import('../api/_lib/claudian-cards.js');
const { FAQ, faqAllowed } = await import('../api/_lib/claudian-faq.js');
const { faqMatch } = await import('../api/_lib/claudian-match.js');
const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8');

const CARD = CARDS.find(c => c.id === 'calls-bell-opens-card'), ENTRY = FAQ.find(e => e.id === 'bell-opens-card');
const PEOPLE = {
  'the admin': { source: 'portal', allTabs: true, tabs: [], leader: false },
  'a holder of the Dashboard': { source: 'portal', allTabs: false, tabs: ['dashboard'], leader: false },
  'a clerk with one screen': { source: 'portal', allTabs: false, tabs: ['upload'], leader: false },
  'a leader on a phone': { source: 'call', allTabs: false, tabs: [], leader: true },
  'an officer on a phone': { source: 'call', allTabs: false, tabs: [], leader: false },
};

test('THE CARD AND THE READY ANSWER EXIST, FOR EVERYBODY: a person of every kind may be sent the card and offered the answer', () => {
  assert.ok(CARD && ENTRY, 'a knowledge card and a ready answer (the standing order of 1 Dec)');
  assert.deepEqual(CARD.tabs, [], 'the card is about no restricted screen');
  assert.equal(CARD.where, 'both'); assert.equal(CARD.leader, false);
  assert.equal(ENTRY.any, true);
  for (const [who, s] of Object.entries(PEOPLE)) { assert.ok(cardAllowed(CARD, s), who + ' may be sent the card'); assert.ok(faqAllowed(ENTRY, s), who + ' is offered the ready answer'); }
  for (const lang of ['sw', 'en']) assert.ok(ENTRY[lang].q.length > 10 && ENTRY[lang].a.length > 100, 'the entry has its question and its answer in ' + lang);
});

test('WHAT THE CARD AND THE ANSWER SAY IS WHAT THE PAGES DO: the arrow, the three kinds of item, the card that opens, no arrow on an item that names nobody, and no figure', async () => {
  const PHONE = await read('public/call.html'), PORTAL = await read('public/app.html'), NOTIFY = await read('api/_lib/notify.js');
  // the arrow: both pages draw a chevron after an item that names a customer, and only after those (the class is added only when the item carries a REF)
  assert.match(PHONE, /\.notifItem\.tap::after\{[^}]*content:"\\203A"/, 'the phone draws the arrow');
  assert.match(PORTAL, /\.nrow\.tap::after\{[^}]*content:"\\203A"/, 'the portal draws the arrow');
  assert.match(PHONE, /\(oref \? ' tap'/, 'the phone adds the tap class only for an item with a REF');
  assert.match(PORTAL, /\(oref \? ' tap'/, 'the portal adds the tap class only for an item with a REF');
  // the three kinds of item the bell holds: the card names them
  for (const kind of ['complaint', 'comment', 'promise']) assert.match(NOTIFY, new RegExp("kind: '" + kind + "'"), 'the bell builds items of kind ' + kind);
  assert.match(CARD.text, /complaints, follow-up comments and today's promises/);
  assert.match(CARD.text, /small arrow/); assert.match(CARD.text, /tap it \(click, on the web\)/); assert.match(CARD.text, /without an arrow is only read/);
  assert.match(CARD.text, /arrears, status, history and the follow-up form/, 'the card that opens carries what the sheet and the drawer carry');
  // both languages say the same things as the card
  for (const [name, words, rx] of [['the English answer', ENTRY.en.a, [/small arrow/, /tap it \(click, on the computer\)/, /that customer's card opens/, /no arrow names no customer and is only read/, /arrears, status, history and the follow-up form/, /not on your lists gets a card that says so, and on the phone a message/]],
    ['the Swahili answer', ENTRY.sw.a, [/mshale mdogo/, /ukiigusa \(kwenye kompyuta, ukibofya\) kadi ya mteja huyo inafunguka/, /isiyo na mshale haitaji mteja, inasomwa tu/, /deni, hali, historia na fomu ya ufuatiliaji/, /kwenye simu anapata ujumbe/]]])
    for (const r of rx) assert.match(words, r, name + ' says ' + r);
  // a rule, never anybody's number: no digit and no link in either answer or in the card
  for (const [name, words] of [['the card', CARD.text], ['the Swahili answer', ENTRY.sw.a], ['the English answer', ENTRY.en.a]]) { assert.ok(!/\d/.test(words), name + ' states no figure'); assert.ok(!/https?:|\/api\//.test(words), name + ' has no link'); }
  // what the page says to an officer when the customer is in none of the books is what the answer says it will
  assert.match(PHONE, /Mteja huyu hayupo kwenye vitabu vyako sasa\. \/ This customer is not in your books now\./);
  assert.match(PORTAL, /Si mdaiwa kwa sasa \/ Not on the current decks/);
});

test('ASKED THE WAY PEOPLE ASK, IN BOTH LANGUAGES, BY EVERY KIND OF PERSON: the ready answer answers and the card is sent', () => {
  const ASKED = ['what happens when i tap a notification', 'can i open a customer from a notification', 'clicking a notification should open the customer card', 'why do some notifications have an arrow and others not',
    'i tapped a notification and nothing opened', 'the bell shows a customer how do i get to their card', 'ninawezaje kufungua mteja kutoka kwenye kengele', 'nikibonyeza arifa ya mteja kwenye kengele hakuna kinachofunguka',
    'naona mteja kwenye kengele naweza kufungua kadi yake', 'nikigusa taarifa kwenye kengele inafungua kadi ya mteja'];
  for (const q of ASKED) for (const [who, s] of Object.entries(PEOPLE)) {
    const m = faqMatch(s, q);
    assert.ok(m.best && m.best.id === 'bell-opens-card' || m.near.some(x => x.id === 'bell-opens-card'), who + ' asks "' + q + '": the ready answer is given or offered');
  }
  for (const q of ASKED.filter(q => !/inafungua|arrow/.test(q))) for (const [who, s] of Object.entries(PEOPLE)) assert.equal((faqMatch(s, q).best || {}).id, 'bell-opens-card', who + ' asks "' + q + '": answered');
  for (const q of ['what happens when i tap a notification', 'can i open a customer from the bell', 'clicking a notification should open the customer card', 'how do i open the customer card from a notification',
    'i tapped a notification and it says the customer is not in my books', 'does tapping a notification open the follow up form', 'the bell shows a promise how do i get to that customer', "where do i see a customer's history from the bell",
    'ninawezaje kufungua mteja kutoka kwenye kengele', 'nikigusa taarifa kwenye kengele inafungua kadi ya mteja'])
    for (const [who, s] of Object.entries(PEOPLE)) assert.ok(pickCards(s, q).some(c => c.id === 'calls-bell-opens-card'), who + ' asks "' + q + '": the card is sent');
  // the entry's own two questions find it, for everybody
  for (const lang of ['sw', 'en']) for (const [who, s] of Object.entries(PEOPLE)) assert.equal((faqMatch(s, ENTRY[lang].q).best || {}).id, 'bell-opens-card', who + ' taps the ' + lang + ' question');
});

test('WHAT IS NOT THIS IS NOT TAKEN BY IT: the line in the phone\'s notification bar, an alert that does not arrive, the dashboard\'s arrows, a tap on a customer in a list', () => {
  const NOT = ['what are the percentages in my phone\'s notification bar', 'kwa nini arifa yangu inasema inasasisha data tu', 'what is ecol in the notification', 'what do the arrows on the dashboard mean',
    'mshale kwenye dashibodi ni wa nini', 'why is there an arrow on the sales card', 'why do i not get imprest notifications on my phone', 'notification ya imprest haiji', 'nikibonyeza hifadhi hakuna kinachotokea',
    'tap the save button and nothing happens', 'do i get a notification when a customer pays', 'sipati arifa ya imprest kwenye simu yangu', 'how do i turn on notifications for the app', 'nawezaje kuwasha arifa za simu',
    'what is the promise to pay tab', 'where do i see my promises', 'how do i log a complaint', 'what happens when i tap a customer in the list', 'nikigusa jina la mteja kwenye orodha inafanya nini',
    'how do i open a customer card from the list'];
  for (const q of NOT) for (const [who, s] of Object.entries(PEOPLE)) {
    const m = faqMatch(s, q);
    assert.ok(!(m.best && m.best.id === 'bell-opens-card') && !m.near.some(x => x.id === 'bell-opens-card'), who + ' asks "' + q + '": the bell\'s answer is neither given nor offered');
    assert.ok(!pickCards(s, q).some(c => c.id === 'calls-bell-opens-card'), who + ' asks "' + q + '": the bell\'s card is not sent');
  }
});

test('THE BELL IS NOT THE STRIP: what the notification bar shows still answers with the strip\'s card and answer, and the bell\'s words are not put in front of it', () => {
  for (const q of ['what are the percentages in my phone\'s notification bar', 'asilimia zilizo kwenye upau wa arifa wa simu ni nini', 'what is ecol in the notification', 'kwa nini arifa yangu inasema inasasisha data tu'])
    for (const [who, s] of Object.entries(PEOPLE)) {
      assert.equal((faqMatch(s, q).best || {}).id, 'month-strip-bar', who + ' asks "' + q + '"');
      assert.deepEqual(pickCards(s, q).map(c => c.id).filter(id => id === 'calls-bell-opens-card'), [], who + ' is not sent the bell card for "' + q + '"');
    }
  // and a question about what the BELL shows is the bell's, not the strip's (the strip's own test holds that these two are not answered with the bar's line)
  for (const q of ['kengele ya arifa inaonyesha nini', 'what does the notification bell show'])
    for (const [who, s] of Object.entries(PEOPLE)) assert.notEqual((faqMatch(s, q).best || {}).id, 'month-strip-bar', who + ' asks "' + q + '"');
});

test('THE KEYS ARE THE ENTRY\'S OWN: no key of the bell touches the dashboard\'s arrows or the strip\'s words, and the three ordinary verbs of a phone (touch, press, click) are not keys of it', async () => {
  const { FAQ_KEYS } = await import('../api/_lib/claudian-faq-keys.js');
  const mine = FAQ_KEYS['bell-opens-card'];
  assert.ok(Array.isArray(mine) && mine.length >= 6, 'the entry has its keys');
  for (const k of ['mshale', 'arrow', 'dashboard', 'dashibodi', 'notification_bar', 'upau_wa_arifa', 'gusa', 'bonyeza', 'bofya']) assert.ok(!mine.includes(k), 'the entry does not have the key ' + k);
  assert.ok(mine.includes('kengele') && mine.includes('bell'), 'the bell\'s own two words are keys');
  assert.ok(CARD.keys.includes('kengele') && CARD.keys.includes('bell'));
  for (const k of ['mshale', 'arrow', 'gusa', 'bonyeza', 'bofya', 'notification', 'notif']) assert.ok(!CARD.keys.includes(k), 'the card does not have the key ' + k + ' (a lone word of the strip, of the dashboard or of any tap on a phone would send it)');
});
