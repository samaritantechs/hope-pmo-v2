/* THE HELPER'S READY ANSWER FOR THE STARS (handbook Part 216, addendum 1).
 *
 *   "So the five stars are there but change color, filling and subtitle according to performance."        -- the owner, 12 Dec 2026
 *   "Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones of all portifolio
 *    not 300."                                                                                            -- the owner, 13 Dec 2026
 *   STANDING (1 Dec 2026, ledger A056): a change staff will see teaches the helper in the same commit, in the staff's words.
 *
 * #909 gave the helper a knowledge card for the stars (used only when the AI is ON). This is the other half: the READY
 * ANSWER, which is what a person gets with the AI off, or by a tap. A ready answer is shown word for word, so what is
 * held here is that its words are the system's:
 *   - the four percentages it names are the lines between the levels in the code (starsFromPctOfTarget), each at its edge;
 *   - the five words are the pages' own (STAR_LEVELS_ in public/call.html and public/app.html), in their order;
 *   - the two yardsticks are the ones the server measures by (an officer at exactly the average reads 100%);
 *   - it is everybody's, finds itself from the ways people ask (the author's own questions: not strangers'), through the
 *     real handler with the AI off, and is NOT given for the neighbours that share a word with it (a lone "start", "very
 *     low" collection, an average of something else);
 *   - a question that asks for the person's own number of stars is offered the answer, never answered with it.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const { starsFromPctOfTarget, officerStarsOf } = await import('../api/_lib/stars.js');
const C = await import('../api/_lib/claudian.js');
const M = await import('../api/_lib/claudian-match.js');
const { CARDS } = await import('../api/_lib/claudian-cards.js');
const { FAQ, faqAllowed, faqChoices } = await import('../api/_lib/claudian-faq.js');
const { FAQ_KEYS } = await import('../api/_lib/claudian-faq-keys.js');
const { fakeDb } = await import('./fake-db.mjs');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const ENTRY = FAQ.find(e => e.id === 'stars-levels'), CARD = CARDS.find(c => c.id === 'calls-stars-levels');
const NOW = Date.parse('2026-12-13T09:00:00Z');
const teamRow = (team, zone, extra = {}) => ({ team, zone, opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, legal: null, collection: null, ...extra });
const bookOff = () => ({ settings: [], teams: [teamRow('TEAM B', 'ZONE X', { manager: 'LEADER ONE' })], performance_records: [], claudian_chats: [] });
const PEOPLE = {
  'the admin': { source: 'portal', allTabs: true, tabs: [], leader: false },
  'a holder of the Dashboard': { source: 'portal', allTabs: false, tabs: ['dashboard'], leader: false },
  'a clerk with one screen': { source: 'portal', allTabs: false, tabs: ['advreq'], leader: false },
  'a leader on a phone': { source: 'call', allTabs: false, tabs: [], leader: true },
  'an officer on a phone': { source: 'call', allTabs: false, tabs: [], leader: false },
};
beforeEach(() => C.resetClaudianForTests());

test('THE READY ANSWER IS EVERYBODY\'S: the entry exists beside the card, is offered to five kinds of person in both languages, and names no screen a phone does not show', () => {
  assert.ok(ENTRY && CARD, 'the ready answer and the knowledge card both exist');
  assert.equal(ENTRY.any, true, 'for everybody: the stars stand on the phone and in the portal');
  for (const [who, s] of Object.entries(PEOPLE)) {
    assert.equal(faqAllowed(ENTRY, s), true, who + ' may be offered it');
    assert.ok(faqChoices(s, 'sw').some(c => c.id === 'stars-levels' && c.q === 'Nyota kando ya jina langu zinamaanisha nini?'), who + ' is offered the Swahili question');
    assert.ok(faqChoices(s, 'en').some(c => c.id === 'stars-levels' && c.q === 'What do the stars beside my name mean?'), who + ' is offered the English question');
  }
  for (const l of ['sw', 'en']) {
    assert.ok(ENTRY[l].a.length <= 420, l + ' is short: ' + ENTRY[l].a.length);
    assert.ok(!/Dashboard|Dashibodi|Settings|sidebar|Call Reports|Teams & Staff/i.test(ENTRY[l].a), l + ' names no portal screen (a phone person reads it too)');
    assert.ok(!/\{[a-zA-Z]+\}/.test(ENTRY[l].a), l + ' carries no placeholder: nothing in it is a setting');
    assert.ok(!/\b300\b/.test(ENTRY[l].a), l + ' does not say 300: an officer is never measured against the calls-a-day target');
  }
});

test('THE FOUR PERCENTAGES ARE THE CODE\'S OWN LINES BETWEEN THE LEVELS, each at its edge, in both languages', () => {
  const edges = t => [...t.matchAll(/(\d+)%/g)].map(m => Number(m[1]));
  // "under 50%", then "from 50%", "from 75%", "from 95%", "from 120%", then "100% is the average"
  for (const l of ['sw', 'en']) assert.deepEqual(edges(ENTRY[l].a), [50, 50, 75, 95, 120, 100], l + ': the numbers the answer states, in order');
  assert.match(ENTRY.en.a, /Very low \(under 50%\), Low \(from 50%\), Fair \(from 75%\), Good \(from 95%\), Excellent \(from 120%\)/);
  assert.match(ENTRY.sw.a, /Chini sana \(chini ya 50%\), Chini \(kuanzia 50%\), Wastani \(kuanzia 75%\), Nzuri \(kuanzia 95%\), Bora \(kuanzia 120%\)/);
  // and the code agrees, at each edge and just under it
  const lines = [[50, 2], [75, 3], [95, 4], [120, 5]];
  for (const [pct, level] of lines) {
    assert.equal(starsFromPctOfTarget(pct), level, 'exactly ' + pct + '% is level ' + level);
    assert.equal(starsFromPctOfTarget(pct - 0.01), level - 1, 'just under ' + pct + '% is level ' + (level - 1));
  }
  assert.equal(starsFromPctOfTarget(0), 1); assert.equal(starsFromPctOfTarget(49.99), 1); assert.equal(starsFromPctOfTarget(500), 5);
  assert.equal(starsFromPctOfTarget(null), null, 'and nothing measured is no level: "No stars: not measured yet"');
  assert.match(ENTRY.en.a, /No stars: not measured yet\.$/); assert.match(ENTRY.sw.a, /Bila nyota: bado haijapimwa\.$/);
});

test('THE FIVE WORDS ARE THE PAGES\' OWN, in their order: the phone\'s and the portal\'s STAR_LEVELS_, the ready answer and the knowledge card say the same five', () => {
  const levelsOf = page => {
    const src = read(page), at = src.indexOf('var STAR_LEVELS_ = [null,');
    assert.ok(at > 0, page + ' has the table');
    const block = src.slice(at, src.indexOf('];', at));
    return [...block.matchAll(/sw:'([^']+)',\s*en:'([^']+)'/g)].map(m => [m[1], m[2]]);
  };
  const phone = levelsOf('public/call.html'), portal = levelsOf('public/app.html');
  assert.equal(phone.length, 5); assert.deepEqual(portal, phone, 'one table in two pages');
  // one language at a time (Part 348): the Swahili answer says the five Swahili words, the English answer and the card (English) the five English ones
  const words = { sw: phone.map(x => x[0]), en: phone.map(x => x[1]) };
  assert.deepEqual(words.sw, ['Chini sana', 'Chini', 'Wastani', 'Nzuri', 'Bora']); assert.deepEqual(words.en, ['Very low', 'Low', 'Fair', 'Good', 'Excellent']);
  for (const l of ['sw', 'en']) {
    let from = 0;
    for (const w of words[l]) { const i = ENTRY[l].a.indexOf(w + ' (', from); assert.ok(i >= from, l + ': "' + w + '" follows the level before it'); from = i + 1; }
  }
  assert.ok(CARD.text.includes(words.en.join(', ')), 'the card names the same five, in order');
});

test('THE TWO YARDSTICKS ARE THE ONES THE SERVER MEASURES BY: an officer against the average of the officers calling today (the average itself reads 100%), a leader on last full week against target', () => {
  // (reworded 24 Dec 2026, handbook Part 319: an officer's stars now move while the app is open)
  assert.match(ENTRY.en.a, /A HOPE Calls officer: customers talked to today against the average of officers calling today \(100% is the average\), updating while the app is open; a leader: last full week against target\./);
  assert.match(ENTRY.sw.a, /Afisa wa HOPE Calls: wateja alioongea nao leo dhidi ya wastani wa maafisa wanaopiga leo \(100% ni wastani\), zinabadilika app ikiwa wazi; kiongozi: wiki kamili iliyopita dhidi ya malengo\./);
  assert.match(ENTRY.en.a, /Tap the stars on the phone for the numbers\./); assert.match(ENTRY.sw.a, /Gusa nyota kwenye simu kuona namba\./);
  // the code: an officer who talked to exactly the average of the officers calling today reads 100%, which the answer's own lines put at the fourth level
  const at = officerStarsOf(5, { officers: 3, reached: 15 });
  assert.equal(at.starsPct, 100); assert.equal(at.stars, 4); assert.equal(at.starsAvg, 5); assert.equal(at.starsN, 3);
  assert.equal(officerStarsOf(6, { officers: 3, reached: 15 }).stars, 5, '120% of the average is the fifth');
  assert.equal(officerStarsOf(2, { officers: 3, reached: 15 }).stars, 1, '40% of the average is the first');
  assert.deepEqual(Object.values(officerStarsOf(4, null)).filter(v => v != null), [], 'and with no average known there is no level at all');
  // the card says the same two yardsticks (it is what the model is handed when the AI is on)
  assert.match(CARD.text, /customers talked to today against the average of officers calling today in all teams \(100% is average\), updating while the app is open; a leader: last full week against target/);
});

const WAYS = ['Nyota kando ya jina langu zinamaanisha nini?', 'What do the stars beside my name mean?', 'nyota zangu zinamaanisha nini', 'nyota ni nini', 'maana ya nyota',
  'nyota tano napataje', 'how do I get five stars', 'kwa nini nina nyota mbili tu leo', 'why do I have only one star today', 'rangi ya nyota imebadilika kwa nini',
  'the stars changed colour what does it mean', 'nyota za meneja zinatokana na nini', 'how are the stars calculated for an officer', 'what does Nzuri under my stars mean',
  'NYOTA ZA HOPE CALLS NI NINI', 'star zangu zimepungua kwa nini', 'what is the star rating', 'wastani wa maafisa ni nini kwenye nyota'];

test('IT FINDS ITSELF FROM THE WAYS PEOPLE ASK, for five kinds of person (the author\'s own questions: not strangers\')', () => {
  for (const q of WAYS) for (const [who, s] of Object.entries(PEOPLE)) {
    const m = M.faqMatch(s, q);
    assert.equal(m.best && m.best.id, 'stars-levels', who + ' asks "' + q + '": ' + JSON.stringify({ best: m.best && m.best.id, near: m.near.map(n => n.id) }));
  }
});

test('WITH THE AI OFF, THROUGH THE REAL HANDLER: a typed question is answered with the ready answer in the panel\'s language, and a tap on it answers', async () => {
  const officer = C.callSubject({ name: 'SOME OFFICER', role: 'OFFICER', is_leader: false }, { teams: ['TEAM B'] }, 'dev-1');
  const leader = C.callSubject({ name: 'SOME LEADER', role: 'MANAGER', is_leader: true }, { teams: ['TEAM B'] }, 'dev-2');
  const clerk = C.portalSubject({ code: 'MADE-UP-CODE-1', name: 'SOME CLERK', role: 'HR', teams: ['TEAM B'], tabs: ['advreq'] });
  for (const [who, subject] of [['an officer', officer], ['a leader on a phone', leader], ['a portal person', clerk]]) {
    for (const q of ['nyota zangu zinamaanisha nini', 'what do the stars mean', 'nyota tano napataje']) {
      const r = await C.claudianHandle(fakeDb(bookOff()), subject, { op: 'ask', q, lang: 'sw' }, { nowMs: NOW, noGap: true });
      assert.equal(r.mode, 'match', who + ': ' + q + ' -> ' + JSON.stringify(r).slice(0, 200));
      assert.equal(r.id, 'stars-levels', who + ': ' + q);
      assert.equal(r.answer, ENTRY.sw.a, 'the ready answer, word for word, in the panel\'s language');
    }
    const en = await C.claudianHandle(fakeDb(bookOff()), subject, { op: 'ask', q: 'what do the stars mean', lang: 'en' }, { nowMs: NOW, noGap: true });
    assert.equal(en.answer, ENTRY.en.a);
    const tap = await C.claudianHandle(fakeDb(bookOff()), subject, { op: 'faq', id: 'stars-levels', lang: 'en' }, { nowMs: NOW, noGap: true });
    assert.equal(tap.answer, ENTRY.en.a, who + ': a tap on the ready question answers');
  }
});

test('A QUESTION THAT ASKS FOR THE PERSON\'S OWN NUMBER OF STARS IS OFFERED THE ANSWER, NEVER ANSWERED WITH IT: a ready answer is a rule and cannot say how many stars anybody has', () => {
  for (const q of ['nina nyota ngapi leo', 'how many stars do I have', 'nyota zangu ni ngapi']) for (const [who, s] of Object.entries(PEOPLE)) {
    const m = M.faqMatch(s, q);
    assert.equal(m.best, null, who + ' asks "' + q + '": not answered');
    assert.equal(m.figure, true, 'it is read as a question about their own figure');
    assert.ok(m.near.some(n => n.id === 'stars-levels'), 'and the answer that says what the stars are is offered');
  }
});

test('THE NEIGHBOURS ARE LEFT ALONE: a lone "start", collection that is "chini sana", an average of something else and the level words by themselves do not bring the stars\' answer, given or offered', () => {
  const NOT = ['where do I start', 'how do I start the day', 'nianze wapi leo', 'how do I restart the app', 'start with which customers',
    'makusanyo yangu yako chini sana nifanyeje', 'my collection is very low what should I do', 'recovery iko chini nifanye nini',
    'wastani wa makusanyo ya timu ni nini', 'what is the average collection of my team', 'what is the officers average talk time',
    'ni bora nianze na orodha gani', 'mteja mzuri ni yupi', 'kazi nzuri inapimwaje', 'what are the company targets', 'Reached % inamaanisha nini?',
    'What is a portfolio call?', 'Ripoti ya simu inaonyesha nini?'];
  for (const q of NOT) for (const [who, s] of Object.entries(PEOPLE)) {
    const m = M.faqMatch(s, q);
    assert.ok(!(m.best && m.best.id === 'stars-levels') && !m.near.some(n => n.id === 'stars-levels'), who + ' asks "' + q + '": the stars\' answer is neither given nor offered: ' + JSON.stringify({ best: m.best && m.best.id, near: m.near.map(n => n.id) }));
  }
  const keys = FAQ_KEYS['stars-levels'];
  assert.ok(!keys.includes('star'), 'a lone "star" is not a key: a stem of four letters touches "start", the advice entry\'s word');
  for (const w of ['chini', 'chini_sana', 'wastani', 'nzuri', 'bora', 'average', 'officers_average']) assert.ok(!keys.includes(w), '"' + w + '" is an ordinary word of the work, not a key of the stars');
  for (const [id, list] of Object.entries(FAQ_KEYS)) if (id !== 'stars-levels') for (const k of list) assert.ok(!/nyota|(^|_)stars?(_|$)/.test(k), id + ' holds a key about the stars: ' + k);
});
