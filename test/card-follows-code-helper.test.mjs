/* CLAUDIAN-PMO KNOWS THAT THE ROLE ON A PERSON'S HR RECORD FOLLOWS THE CODE THEY SIGN IN WITH (handbook Part 342; the standing order A056: a change that staff will see
   teaches the helper in the same commit).

     "Some staff had different roles before so when they login with correct Code or code and staff ID, the role sitting in db should update. Since I already gave them
      the code to use"                                                   -- the owner, 28 Dec 2026

   One card and one ready answer were added and one older card reworded. Held here:
     - who is sent which (the new card and the ready answer: the holders of HR staff data or of User management, never a phone, never a person who holds neither);
     - that what they say is what the code does (the rule itself is asked, and the page's own words are read);
     - that the reworded card is EXACTLY as long as it was (a card's length decides which third card rides with it) and says what the request screens now say;
     - that the new ready answer takes no question that is not its own;
     - that staff read nothing here they must not (not a word of the write-off, of the phone's readings, of anybody's code or ID).
   Made-up teams only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findWords, STAFF_CHECKLIST, DATA_WORDS } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const K = await import('../api/_lib/claudian-cards.js');
const M = await import('../api/_lib/claudian-match.js');
const { FAQ, faqAllowed } = await import('../api/_lib/claudian-faq.js');
const RULE = await import('../api/_lib/card-follows-code.js');

const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
const HR = { source: 'portal', allTabs: false, tabs: ['dashboard', 'advstaff'], leader: false };              // a holder of HR staff data
const CODES = { source: 'portal', allTabs: false, tabs: ['dashboard', 'usermgmt'], leader: false };           // a holder of User management
const MANAGER = { source: 'portal', allTabs: false, tabs: ['dashboard', 'advreq', 'leavereq'], leader: false }; // a manager in the portal: neither screen
const PHONE_LEADER = { source: 'call', allTabs: false, tabs: [], leader: true };
const PHONE_OFFICER = { source: 'call', allTabs: false, tabs: [], leader: false };
const card = id => K.CARDS.find(c => c.id === id);
const ids = (who, q) => K.pickCards(who, q).map(c => c.id);
const entry = id => FAQ.find(e => e.id === id);
const NEW_CARD = 'hr-role-follows-code', NEW_ANSWER = 'role-follows-code', OLD_CARD = 'hr-request-name-missing';
const TEAMS = [{ team: 'TEGETA', gmo: 'SECOND GMO', zone: 'COAST' }, { team: 'UBUNGO', gmo: 'SECOND GMO', zone: 'COAST' }, { team: 'ALFA', gmo: 'FIRST GMO', zone: 'NORTH' }];

test('the card exists, inside the ceilings, for the holders of HR staff data or of User management, in the portal', () => {
  const c = card(NEW_CARD);
  assert.ok(c, 'the card exists');
  assert.ok(c.text.length <= 340, 'it fits as the third card: ' + c.text.length);
  assert.ok(c.keys.length >= 5 && c.keys.length <= 24, 'it has ' + c.keys.length + ' keys');
  assert.deepEqual([c.tabs, c.where, c.leader], [['advstaff', 'usermgmt'], 'web', false]);
});

test('WHO IS SENT IT: the admin, a holder of HR staff data, a holder of User management; never a phone, never a person who holds neither screen', () => {
  const asks = [
    'kwa nini wadhifa kwenye HR umebadilika wenyewe',
    'why did the role on an HR record change by itself',
    'I edited a staff role on HR and it was rewritten after they signed in',
    'does the HR record follow the code a person signs in with',
    'the role keeps changing back after I correct it',
    'nani amebadilisha cheo cha huyu mfanyakazi',
  ];
  for (const q of asks) {
    for (const [name, who] of [['an admin', ADMIN], ['a holder of HR staff data', HR], ['a holder of User management', CODES]])
      assert.ok(ids(who, q).includes(NEW_CARD), name + ' asking "' + q + '" is sent the card: ' + ids(who, q).join());
    // PRIVACY AS MECHANISM: what a sign-in writes on the HR record is told to the people who keep those records and those codes, and to nobody else
    for (const [name, who] of [['a manager in the portal', MANAGER], ['a leader\'s phone', PHONE_LEADER], ['an officer\'s phone', PHONE_OFFICER]])
      assert.ok(!ids(who, q).includes(NEW_CARD), name + ' is not sent it: "' + q + '"');
  }
  assert.equal(K.cardAllowed(card(NEW_CARD), PHONE_LEADER), false); assert.equal(K.cardAllowed(card(NEW_CARD), PHONE_OFFICER), false);
});

test('every key of the card is a phrase (or the one word "rewritten"), and no other card holds one: a key is a trigger, and a lone ordinary word rides on unrelated questions', () => {
  const c = card(NEW_CARD);
  for (const k of c.keys) {
    assert.ok(k.includes('_') || k === 'rewritten', '"' + k + '" is a phrase, not a lone word');
    assert.deepEqual(K.CARDS.filter(o => o.id !== NEW_CARD && o.keys.includes(k)).map(o => o.id), [], k + ' is held by no other card');
  }
  // the draft key that tools/claudian-cards-compare.mjs put right before this shipped stays out: it brought the card to a question about the defaulters' rotation
  assert.ok(!c.keys.includes('role_chang'));
  assert.ok(!ids(ADMIN, 'How often does the owner role change?').includes(NEW_CARD));
});

test('WHAT THE CARD SAYS IS WHAT THE RULE DOES: the role follows the code; a one-team manager\'s team too; the zone of officers, managers and GMOs; an edit on HR alone is written again', () => {
  const t = card(NEW_CARD).text;
  for (const part of [/At sign-in the role on a person's HR record follows their access code/, /a one-team manager's team too; officers', managers' and GMOs' zone/,
    /Change a role on the code in User management: an edit on HR alone is rewritten at next sign-in/, /Red "name does not match" there: that code's Staff ID is someone else's on HR; Edit, Remove Staff ID/])
    assert.ok(part.test(t), 'says ' + part);
  const was = (role, zone) => ({ role, zone, status: 'Active' });
  // "the role ... follows their access code", "a one-team manager's team too", and the manager's zone
  assert.deepEqual(RULE.cardPatch(was('Field Officer - ALFA', 'NORTH'), { role: 'MANAGER', teams: ['TEGETA'] }, TEAMS), { role: 'MANAGER - TEGETA', zone: 'COAST' });
  assert.deepEqual(RULE.cardPatch(was('Manager - ALFA', 'NORTH'), { role: 'MANAGER', teams: ['TEGETA'] }, TEAMS), { role: 'Manager - TEGETA', zone: 'COAST' });
  // "officers', managers' and GMOs' zone": those three kinds and no other role
  assert.deepEqual(['FIELD OFFICER', 'MANAGER', 'GMO', 'OPM', 'HR', 'PMO COLLECTION', 'LEGAL OFFICER'].map(r => RULE.placeKind(r)), ['officer', 'manager', 'gmo', null, null, null, null]);
  assert.deepEqual(RULE.cardPatch(was('GMO', 'NORTH'), { role: 'GMO', teams: ['TEGETA', 'UBUNGO'] }, TEAMS), { zone: 'COAST' });
  assert.deepEqual(RULE.cardPatch(was('Manager', 'NORTH'), { role: 'HR', teams: null }, TEAMS), { role: 'HR' }, 'another role: the role only, the zone left to HR');
  // "an edit on HR alone is rewritten at next sign-in": a card HR set to another role than the code's is written again, and one that already follows is left alone
  assert.deepEqual(RULE.cardPatch(was('Credit Analyst', 'COAST'), { role: 'MANAGER', teams: ['TEGETA'] }, TEAMS), { role: 'MANAGER - TEGETA' });
  assert.equal(RULE.cardPatch(was('Manager - TEGETA', 'COAST'), { role: 'MANAGER', teams: ['TEGETA'] }, TEAMS), null);
  // "At sign-in": the four doors ask the one rule
  for (const f of [['api', '_lib', 'call-core.js'], ['api', '_lib', 'portal-core.js'], ['api', 'me.js']]) assert.ok(/await cardFollowsCode\(/.test(read(...f)), f.join('/') + ' asks the rule');
  // 'Red "name does not match" there ... Edit, Remove Staff ID': the words User management draws
  const admin = read('public', 'mod', 'admin.js');
  assert.ok(/<span class="chip bad">jina haliendani \/ name does not match<\/span>/.test(admin), 'the red mark beside a code whose Staff ID is under another name');
  assert.ok(/Ondoa Staff ID \/ Remove Staff ID<\/button>/.test(admin), 'and the button that takes the Staff ID off the code');
});

test('THE OLDER CARD THIS CHANGE REWORDS IS EXACTLY AS LONG AS IT WAS, and says what the request screens themselves now say: a sign-in puts the role right, HR sets a zone', () => {
  const c = card(OLD_CARD);
  assert.equal(c.text.length, 380, 'its length decides which third card rides with it: ' + c.text.length);
  assert.ok(/If it says HR holds another role or zone, sign in again: HR's role follows the code\. Else your team needs a zone on Teams & Staff \(its GMO's counts\): ask HR\./.test(c.text));
  const core = read('api', '_lib', 'portal-core.js');
  assert.ok(/Your HR record has another role or zone than this sign-in, so you were not recognised\. Sign in again \(HOPE Calls, or here with your own code\): the HR record follows the code you sign in with\. If it still says this, ask HR to set the right zone\./.test(core),
    'the words a request screen shows');
  assert.ok(/Ingia tena \(HOPE Calls, au hapa kwa msimbo wako mwenyewe\): rekodi ya HR hufuata msimbo unaoingia nao\. Ikiendelea hivi, mwambie HR aweke zone sahihi\./.test(core), 'in both languages');
  assert.equal(/Ask HR to set the right role/.test(core), false, 'nobody is sent to HR for a role any more');
});

test('THE READY ANSWER (the helper with the AI off): for the holders of HR staff data or of User management, found from its own question in both languages, never offered to anybody else', () => {
  const e = entry(NEW_ANSWER);
  assert.ok(e, 'the ready answer exists');
  assert.deepEqual(e.tabs, ['advstaff', 'usermgmt']);
  for (const l of ['sw', 'en']) assert.ok(e[l].a.length <= 420, l + ' is ' + e[l].a.length + ' characters');
  for (const l of ['sw', 'en']) {
    for (const who of [ADMIN, HR, CODES]) { const r = M.faqMatch(who, e[l].q); assert.ok(r.best && r.best.id === e.id, 'found by its own question: ' + JSON.stringify(who.tabs) + ' ' + JSON.stringify(r)); }
    for (const who of [MANAGER, PHONE_LEADER, PHONE_OFFICER]) {
      assert.equal(faqAllowed(e, who), false);
      const r = M.faqMatch(who, e[l].q);
      assert.ok(!(r.best && r.best.id === e.id) && !r.near.some(n => n.id === e.id), 'and nobody else is answered from it or offered it: ' + JSON.stringify(who));
    }
  }
  // what it says is what the rule does (the same facts as the card, in both languages)
  assert.ok(/hufuata msimbo ambao mhusika anaingia nao \(HOPE Calls au portal\)/.test(e.sw.a) && /follows the access code the person signs in with \(HOPE Calls or portal\)/.test(e.en.a));
  assert.ok(/hujisahihisha anapoingia tena/.test(e.sw.a) && /corrects itself at the next sign-in/.test(e.en.a));
  assert.ok(/Timu ya meneja wa timu moja nayo hufuata, na zone ya afisa, meneja na GMO/.test(e.sw.a) && /A one-team manager's team follows too, and the zone of officers, managers and GMOs/.test(e.en.a));
  assert.ok(/Admin hubadilisha msimbo: kubadilisha HR pekee hurudishwa mtu akiingia tena/.test(e.sw.a) && /the Admin changes the code: an edit on HR alone is rewritten at the next sign-in/.test(e.en.a));
});

test('THE NEW READY ANSWER TAKES NO QUESTION THAT IS NOT ITS OWN: every known question, put to five kinds of person without it and with it, gets the answer it got and is not offered it', () => {
  /* A ready answer's keys are measured, not trusted (handbook Part 163): the questions of both fixtures and every older answer's own question, as an admin, a holder of HR staff
     data, a manager in the portal, a leader's phone and an officer's phone. A later change that makes this answer the answer to an older question must show here that it meant to. */
  const FIX = JSON.parse(read('test', 'fixtures', 'claudian-faq-questions.json'));
  const CARDQ = JSON.parse(read('test', 'fixtures', 'claudian-cards-questions.json'));
  const OLD = FAQ.filter(e => e.id !== NEW_ANSWER);
  assert.equal(FAQ.length - OLD.length, 1);
  const qs = new Set();
  for (const v of Object.values(FIX.entries)) for (const q of [...(v.direct || []), ...(v.near || [])]) qs.add(q);
  for (const q of [...FIX.uncovered, ...FIX.offtopic]) qs.add(q);
  for (const r of CARDQ.suite) qs.add(r.q);
  for (const [id, list] of Object.entries(CARDQ.own)) if (id !== NEW_CARD) for (const q of list) qs.add(q);
  for (const e of OLD) { qs.add(e.sw.q); qs.add(e.en.q); }
  assert.ok(qs.size > 3000, 'the known questions were found: ' + qs.size);
  const moved = [];
  for (const q of qs) for (const [name, who] of [['admin', ADMIN], ['hr', HR], ['manager', MANAGER], ['leader phone', PHONE_LEADER], ['officer phone', PHONE_OFFICER]]) {
    const was = M.matchFrom(OLD, e => faqAllowed(e, who), q), now = M.matchFrom(FAQ, e => faqAllowed(e, who), q);
    const a = was.best ? was.best.id : null, b = now.best ? now.best.id : null;
    if (a !== b || now.near.some(n => n.id === NEW_ANSWER)) moved.push(name + ': ' + JSON.stringify(q).slice(0, 80) + ' ' + a + ' => ' + b + ' | ' + now.near.map(n => n.id).join());
  }
  assert.deepEqual(moved.slice(0, 6), [], moved.length + ' known question(s) changed their ready answer, or are offered the new one');
});

test('STAFF READ NOTHING HERE THEY MUST NOT: not a word of the write-off or of the phone\'s readings, nobody\'s name, code or ID, and no made-up example of an ID', () => {
  const texts = [card(NEW_CARD).text, card(OLD_CARD).text];
  for (const l of ['sw', 'en']) texts.push(entry(NEW_ANSWER)[l].q, entry(NEW_ANSWER)[l].a);
  const core = read('api', '_lib', 'portal-core.js');
  const said = /roster: '([^']+)'\s*\n\s*\+ '([^']+)'/.exec(core);
  assert.ok(said, 'the request screens\' own words were found');
  texts.push(said[1], said[2]);
  for (const t of texts) {
    assert.deepEqual(findWords(t, STAFF_CHECKLIST.filter(([, label]) => label !== 'the rule')), [], 'a word staff must not read: ' + t.slice(0, 60));
    assert.deepEqual(findWords(t, DATA_WORDS), [], 'a word of the phone\'s readings: ' + t.slice(0, 60));
    assert.ok(!/[A-Z]{2,4}\/\d{2,4}\/\d{4}/.test(t), 'no staff ID, real or made up, is written out: ' + t.slice(0, 60));
  }
});
