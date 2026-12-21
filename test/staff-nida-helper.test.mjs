/* CLAUDIAN-PMO KNOWS THE NIDA RULE (handbook Part 252; the standing order A056: a change that staff will see teaches the helper in the same commit).
   "Nida no may act alternative primary key when adding staff it happens am adding the same nida then prompt to merge staff details into existing staff card - NIDA no cant be on more
   than one user - but not compulsory field to fill as it is" (the owner, 19 Dec). The card hr-staff-nida says it, is sent only to a person who holds the HR staff tab, and is found by
   the way people ask. What the card says is held to the code it describes: a card the helper trusts and that is wrong costs somebody a decision. */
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
const card = K.CARDS.find(c => c.id === 'hr-staff-nida');
const ids = (who, q) => K.pickCards(who, q).map(c => c.id);

test('the card says a NIDA is one staff\'s, optional, that adding it again adds nobody and merges by ticked boxes, and that a card cannot be edited to another\'s NIDA', () => {
  assert.ok(card, 'the card exists');
  assert.ok(card.text.length <= K.MAX_CARD_CHARS, 'inside the ceiling: ' + card.text.length);
  for (const part of [
    /A NIDA is one staff's and optional\./,
    /whose NIDA is already on a card adds nobody/,
    /you tick the boxes to take, then Merge/,
    /empty boxes fill, others are replaced, the start date only if empty/,
    /A card cannot be edited to another's NIDA\./,
    /A NIDA on two cards: fix the wrong number\./,
  ]) assert.ok(part.test(card.text), 'says ' + part);
  assert.deepEqual(card.tabs, ['advstaff'], 'for the people who hold the HR staff tab, and nobody else');
  assert.equal(card.where, 'web', 'the portal\'s screen: no phone is sent it');
  assert.ok(!/\b\d{6,}\b/.test(card.text), 'no number of anybody\'s is in a card');
});

test('the card is found by the way people ask, by the people who hold the HR staff tab', () => {
  const asked = [
    'what happens if I add a staff whose NIDA number is already on file',
    'can two staff have the same NIDA number',
    'nikiongeza staff mwenye NIDA ambayo tayari ipo kwenye mfumo inakuwaje',
    'mfumo hauniruhusu kuongeza mtu huyu naambiwa NIDA iko kwa mtu mwingine kwa nini',
    'naona dirisha la kuunganisha kadi ya staff linafanya nini',
    'how do I merge a new staff entry into the existing staff card',
    'staff aliyeacha kazi amerudi nimwongeze upya au nifanye nini',
    'nimebadilisha NIDA ya staff inakataa inasema iko kwa staff mwingine',
  ];
  for (const q of asked) {
    assert.ok(ids(HR, q).includes('hr-staff-nida'), 'an HR person asking "' + q + '" is sent the card: ' + ids(HR, q).join());
    assert.ok(ids(ADMIN, q).includes('hr-staff-nida'), 'so is an admin: ' + ids(ADMIN, q).join());
    // PRIVACY AS MECHANISM: a person who does not hold the screen, and a phone, are never sent it
    assert.ok(!ids(OTHER_SCREEN, q).includes('hr-staff-nida'), 'a person with another screen is not sent it: "' + q + '"');
    assert.ok(!ids(PHONE, q).includes('hr-staff-nida'), 'a phone is not sent it: "' + q + '"');
  }
});

test('its keys are phrases only this card has (a key is a trigger), and the questions of other cards do not bring it', () => {
  assert.ok(card.keys.length <= 24, 'inside the ceiling of keys: ' + card.keys.length);
  const shared = card.keys.filter(k => K.CARDS.some(c => c.id !== card.id && c.keys.includes(k)));
  assert.deepEqual(shared, ['unganisha'], 'only the verb "to join" is shared with another card: every other key is this card\'s alone');
  // none of them is a lone ordinary word of the work (the one-slip rule would match "imerudi" to a plain "amerudi"): the one single-word key is the verb above
  assert.deepEqual(card.keys.filter(k => !k.includes('_')), ['unganisha']);
  // "nida" alone belongs to the register's own card: it must not be taken for this one's key
  assert.ok(!card.keys.includes('nida') && K.CARDS.find(c => c.id === 'hr-staff-register').keys.includes('nida'));
  // a question that is about a NIDA but not about the same number on two cards stays with the register's card (the one-slip rule must not widen it either)
  for (const q of ['Nimebadilisha GMO name kwenye Teams & Staff lakini baadaye imerudi kwa jina la zamani. Why does it revert?', 'what does NIDA stand for', 'nina ongeza staff mpya nikijaza NIDA ya tarakimu 20']) {
    assert.ok(!ids(HR, q).includes('hr-staff-nida'), 'not brought by "' + q + '"');
  }
});

test('what the card says is what the form and the server do', () => {
  const adv = fs.readFileSync(path.join(ROOT, 'public', 'mod', 'advance.js'), 'utf8');
  const core = fs.readFileSync(path.join(ROOT, 'api', '_lib', 'portal-core.js'), 'utf8');
  // "may be left empty": a NIDA with no digit but zeros is no number, so it never collides
  assert.ok(/const nidaKey_ = v => \{ const d = digitsCell\(v\); return d && \/\[1-9\]\/\.test\(d\) \? d : null; \};/.test(core), 'a NIDA with no non-zero digit is no NIDA');
  assert.ok(!/id="asNida"[^>]*required/.test(adv), 'the form does not mark the NIDA box required');
  // "adds nobody": an add whose NIDA is on a card goes to the merge, which answers the prompt and writes nothing until the person says
  assert.ok(/if \(holders\.length === 1\) return advStaffMerge_\(db, user, p, \{ zones, holder: holders\[0\], key: nidaK, fields, team, at \}\);/.test(core), 'one holder sends the add to the merge');
  // "On two cards, nothing merges": a NIDA that is already on several cards is merged into none of them (choosing one would be a guess), and the refusal names every card the viewer may see
  assert.ok(/if \(holders\.length > 1\) throw advNidaTaken_\(zones, holders\);/.test(core), 'several holders refuse the add');
  assert.ok(/if \(!into\) return \{ needsMerge: true, created: false, merged: false,/.test(core), 'without mergeInto the answer is the prompt, nothing written');
  // "you tick the boxes to take, then Merge": a box for each, and a button that sends the ticked ones
  assert.ok(/class="asTake"/.test(adv) && /id="asMergeGo"/.test(adv) && /Unganisha kwenye ' \+ esc\(e\.id\) \+ ' \/ Merge into '/.test(adv), 'the page draws a box for each and the Merge button');
  // "empty boxes fill, others are replaced, the start date only if empty"
  assert.ok(/take: state === 'fill' \|\| \(state === 'differs' && key !== 'reg_date'\)/.test(core), 'a box that holds nothing fills, one that differs is replaced, the start date only fills');
  // "A card cannot be edited to a NIDA another card has": an edit to another card's NIDA is refused unless the card kept its own
  assert.ok(/if \(holders\.length && nidaKey_\(existing\.nida\) !== nidaK\) throw advNidaTaken_\(zones, holders\);/.test(core), 'an edit onto another card\'s NIDA is refused');
});
