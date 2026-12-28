/* CLAUDIAN-PMO KNOWS THAT THE ADVANCE REQUEST SCREEN RECOGNISES YOU (handbook Part 255; the standing order A056: a change that staff will see teaches the helper in the same commit).
   "Advance page must show user data on top when requesting since they are in their own profile already and even rows of their own past advances" (the owner, 19 Dec 2026).
   The card hr-request-own-profile says it, is sent only to a person who holds the Advance request screen, and is found by the way people ask; the ready answer (the path with the AI
   off) and the one-line note of the screen say the same. What they say is held to the code they describe: a card the helper trusts and that is wrong costs somebody a decision.

   SINCE 26 Dec 2026 (handbook Part 332) NOBODY IS TOLD TO PICK THEIR NAME: "i think we agreed never to find (Chagua jina lako juu ili kuomba dakika au MB. / Pick your name above to
   ask for minutes or MB.) such in request since now everyone has their a/cs unless tell them to login with their id input if they didnt fill it" (the owner). The card, the two
   ready answers and the two screens' notes say that now, for the Advance request, its minutes and MB card and the Leave request, and say what a person who is not recognised
   does: the screen tells them why and has a box for their Staff ID. */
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

test('the card says nobody picks a name on the three request screens, who is recognised and how, what a person who is not recognised finds, and what is then on top', () => {
  assert.ok(card, 'the card exists');
  assert.ok(card.text.length <= 340, 'a card of 340 characters or less always fits as the third behind two older cards of 380 (the cap is 1,100): ' + card.text.length);
  for (const part of [
    /On Advance request, its minutes\/MB card and Leave request you pick no name/,
    /the system knows you by a phone HOPE Calls registered with your Staff ID/,
    /or by your access code carrying your Staff ID/,
    /Not recognised\? The screen says why and has a box for your Staff ID/,
    /On top: your details, bank, last four account digits, past requests/,
  ]) assert.ok(part.test(card.text), 'says ' + part);
  assert.ok(!/pick your name|pick a name|choose your name/i.test(card.text), 'it tells nobody to pick their name');
  assert.deepEqual(card.tabs, ['advreq', 'leavereq'], 'for the people who hold the Advance request or the Leave request screen, and nobody else');
  assert.equal(card.where, 'web', 'the portal\'s screen: no phone is sent it');
  assert.ok(!/\b\d{6,}\b/.test(card.text), 'no number of anybody\'s is in a card');
  // the older card of the same two screens ("my name is not on the list") no longer describes a list staff are shown
  const missing = K.CARDS.find(c => c.id === 'hr-request-name-missing');
  assert.ok(missing && missing.text.length === 380, 'exactly the length it had: ' + (missing && missing.text.length));
  // (handbook Part 334, 26 Dec 2026: customer service picks a name only while it signs in with its one code alone; signed in by Staff ID it is known like everybody else, so the card's
  //  last sentence says so. The card is kept at exactly 380 characters: its length decides which third card rides with it.)
  // (handbook Part 342, 28 Dec 2026: the role on a person's HR record follows the code they sign in with, so the way out of "HR holds another role" is a sign-in, not an edit
  //  by HR; what is left for HR is the zone. Still exactly 380 characters.)
  for (const part of [/show no name list: you are known by your Staff ID/, /If it says HR holds another role or zone, sign in again: HR's role follows the code\./, /Else your team needs a zone on Teams & Staff \(its GMO's counts\): ask HR\./, /Admins pick a name; Customer service too unless it signed in by Staff ID/])
    assert.ok(part.test(missing.text), 'the older card says ' + part);
  assert.ok(!/must match Roles & access/.test(missing.text), 'and no longer sends a person to HR for a role the code gives');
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
    // what the screen tells a person it cannot recognise (26 Dec 2026), asked back to the helper
    'omba advance inasema sijatambuliwa kwa Staff ID yangu nifanyeje',
    'the advance request says I am not recognised by my Staff ID what do I do',
    'nimeambiwa nijaze Staff ID yangu ili kuomba dakika au MB naijaza wapi',
    'where do I type my staff id so that the request screen knows me',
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

test('what the card, the ready answers and the screens\' notes say is what the screens and the server do', () => {
  const adv = rd('public/mod/advance.js'), lv = rd('public/mod/leave.js'), ask = rd('public/mod/ask.js'), app = rd('public/app.html'), core = rd('api/_lib/portal-core.js');
  // the two proofs: a handset HOPE Calls registered by staff ID (advDeviceState_), and a personal access code that carries a Staff ID (access_codes.staff_id)
  assert.ok(/async function advDeviceState_\(db, dev\)/.test(core) && /from\('call_users'\)\.select\('staff_id, is_leader, active'\)\.eq\('device_id', d\)/.test(core), 'the device proof exists');
  assert.ok(/async function advLinkedIdentity_\(db, user\)/.test(core) && /from\('access_codes'\)\s*\.select\('staff_id'\)/.test(core), 'the link proof reads access_codes.staff_id');
  // who is never resolved: an admin, customer service, a view-only code and a lost phone (so the card does not promise it to them)
  assert.ok(/!user\.teamCode && !admin && !cs && !user\.readOnly && !user\.lost/.test(core), 'a personal code that is not an admin, customer service, view-only or lost');
  // "you pick no name": ONE rule decides who is asking, and the three request screens and their three requests all ask it
  assert.ok(/function advAsker_\(user, proof, zones\)/.test(core), 'the one rule');
  for (const fn of ['advRequestPage', 'advRequest', 'leaveRequestPage', 'leaveRequest', 'bundleWho_']) {
    const at = core.indexOf('async function ' + fn + '(');
    assert.ok(at > 0, fn + ' exists');
    const body = core.slice(at, core.indexOf('\nasync function ', at + 20) > 0 ? core.indexOf('\nasync function ', at + 20) : at + 9000);
    assert.ok(/advProof_\(db, user, /.test(body) && /advAsker_\(user, /.test(body), fn + ' reads the proof and asks the one rule');
  }
  // "Admins pick a name; Customer service too unless it signed in by Staff ID": the list of names is sent to a sign-in that still chooses one, and to nobody else
  assert.ok(/staff: asker\.pick \? staff : \[\]/.test(core), 'the names leave the server only for a sign-in that picks');
  assert.equal((core.match(/staff: asker\.pick \? staff : \[\]/g) || []).length, 2, 'on the advance page and on the leave page');
  assert.ok(/const ADV_PICK_WORDS = \{\s*admin: [^\n]+\n\s*cs: [^\n]+\n\s*old: /.test(core), 'three kinds of sign-in still choose: an admin, customer service, and a book that cannot prove anybody');
  // "Not recognised? The screen says why": the server's own words go with the page, and ONE block (mod/ask.js, the helper module both screens fetch) draws them on both
  assert.ok(/mineNote: asker\.why \? ADV_ASK_WORDS\[asker\.why\] : null/.test(core), 'the reason is the server\'s own words');
  assert.ok(/function askHow_\(d\)/.test(ask) && /function askWho_\(d, c, extra\)/.test(ask), 'one drawing of "who is asking"');
  assert.ok(/askWho_\(/.test(adv) && /askWho_\(/.test(lv) && /modLoad_\('ask'\)/.test(adv) && /modLoad_\('ask'\)/.test(lv), 'both request screens fetch it and draw it');
  // "...and has a box for your Staff ID": the box and its button, saved by the Dashboard card's own function
  assert.ok(/<input id="askIdInput" type="text"/.test(ask) && /<button type="button" class="btn" onclick="return askIdSave_\(this\)">/.test(ask), 'the box and its button');
  assert.ok(/function staffIdSave_\(inp, btn, after\)/.test(app) && /staffIdSave_\(document\.getElementById\('askIdInput'\), btn, /.test(ask), 'one save for the Dashboard card and the request screens');
  assert.ok(/Staff ID yangu \/ My Staff ID<\/div>/.test(app), 'the Dashboard card it is the same as has that name');
  assert.ok(ask.includes('it is the same one as the "Staff ID yangu / My Staff ID" card on the Dashboard'), 'and the box says so');
  // "the last four digits of the account": the server sends accountLast4 and never the whole number; the page draws it as four digits after asterisks
  assert.ok(/accountLast4: real && digits \? digits\.slice\(-4\) : null/.test(core), 'the server sends the last four digits');
  assert.ok(/'\*\*\*\* ' \+ esc\(m\.accountLast4 \|\| ''\)/.test(adv), 'the page draws four asterisks and the last four digits');
  // "your details, bank ...": the rows of the block on top
  for (const label of ['Jina lako / Your name', 'Staff ID', 'Wadhifa / Role', 'Zone', 'Benki / Bank', 'Akaunti / Account']) assert.ok(adv.includes('<span>' + label + '</span>'), 'the block on top has the row ' + label);
  // "past requests": each page's table is the person's own rows, without the zone's history
  assert.ok(/if \(d\.mine\)\{\s*S\.rows = d\.myHistory \|\| \[\];/.test(adv), 'the advance table is the person\'s own');
  assert.ok(/if \(d\.mine\)\{\s*S\.rows = d\.myHistory \|\| \[\];/.test(lv), 'and so is the leave table');
  // the ready answers (the AI off) say the same in both languages; the advance one keeps its amounts placeholder
  const e = FAQ.find(x => x.id === 'advance-ask'), l = FAQ.find(x => x.id === 'leave-ask');
  assert.ok(e && e.sw.a.includes('{advAmountsMineSw}') && e.en.a.includes('{advAmountsMineEn}'), 'the ready answer keeps the role\'s amounts');
  assert.ok(/HOPE Calls/.test(e.sw.a) && /tarakimu nne za mwisho/.test(e.sw.a) && /maombi yako ya zamani/.test(e.sw.a), 'in Swahili');
  assert.ok(/HOPE Calls/.test(e.en.a) && /last four digits/.test(e.en.a) && /past requests/.test(e.en.a), 'in English');
  for (const x of [e, l]) {
    assert.ok(/Huchagui jina: mfumo unakutambua kwa Staff ID yako/.test(x.sw.a), x.id + ' says nobody picks a name, in Swahili');
    assert.ok(/You pick no name: the system knows you by your Staff ID/.test(x.en.a), x.id + ' says it in English');
    assert.ok(!/chagua jina lako|pick your name/i.test(x.sw.a + x.en.a), x.id + ' tells nobody to pick their name');
    assert.ok(x.sw.a.length <= 420 && x.en.a.length <= 420, x.id + ' stays short: ' + x.sw.a.length + ', ' + x.en.a.length);
  }
  // the one-line notes of the two screens the model always has
  for (const t of ['advreq', 'leavereq']) {
    const note = TAB_NOTES[t][1];
    assert.ok(/the system knows who you are by your Staff ID/.test(note) && /nobody picks their name/.test(note) && note.length <= 260, 'the note of ' + t + ' says it, inside its limit: ' + note.length);
  }
});
