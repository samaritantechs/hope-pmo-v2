/* CLAUDIAN-PMO KNOWS THAT A CODE SEVERAL PEOPLE SHARE NEEDS EACH PERSON'S OWN STAFF ID (handbook Part 334; the standing order A056: a change that staff will see teaches the
   helper in the same commit).

     "so then ill give cs agents thier IDs and prevent their sign in without ID"   -- the owner, 26 Dec 2026

   Two cards and two ready answers were added and three older cards and one older ready answer reworded. Held here:
     - who is sent which (the staff's card: everybody on the portal and a leader's phone, never an officer's phone; the admin's card and ready answer: the holders of Settings);
     - that what they say is what the code does (the words of the refusals, the Settings card and its second box, who is never asked, what a blank box means);
     - that the three reworded cards are EXACTLY as long as they were: a card's length decides which third card rides with it (the picker fills 1,100 characters by score and
       skips what does not fit), so a card reworded three characters shorter changed what a lawyer was sent for an unrelated question before this shipped;
     - that staff read nothing here they must not (not a word of the write-off, of the phone's readings, of anybody's code or ID). */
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
const OWN = await import('../api/_lib/own-id.js');

const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
const SETTINGS = { source: 'portal', allTabs: false, tabs: ['settings'], leader: false };
const AGENT = { source: 'portal', allTabs: false, tabs: ['dashboard', 'advreq', 'leavereq'], leader: false };   // a customer service agent in the portal: no Settings
const PHONE_LEADER = { source: 'call', allTabs: false, tabs: [], leader: true };
const PHONE_OFFICER = { source: 'call', allTabs: false, tabs: [], leader: false };
const card = id => K.CARDS.find(c => c.id === id);
const ids = (who, q) => K.pickCards(who, q).map(c => c.id);
const STAFF_CARD = 'calls-shared-code-staff-id', ADMIN_CARD = 'admin-shared-code-roles';
const entry = id => FAQ.find(e => e.id === id);

test('the two cards exist, each inside the ceilings, each for its own people', () => {
  const s = card(STAFF_CARD), a = card(ADMIN_CARD);
  assert.ok(s && a, 'both cards exist');
  for (const c of [s, a]) {
    assert.ok(c.text.length <= 340, c.id + ' fits as the third card: ' + c.text.length);
    assert.ok(c.keys.length >= 5 && c.keys.length <= 24, c.id + ' has ' + c.keys.length + ' keys');
  }
  // the staff's card: no screen to hold, the portal and the phone, and on the phone a leader's only (an officer signs in with a team code and has always typed a Staff ID)
  assert.deepEqual([s.tabs, s.where, s.leader], [[], 'both', true]);
  // the admin's card: the holders of Settings, in the portal
  assert.deepEqual([a.tabs, a.where, a.leader], [['settings'], 'web', false]);
});

test('WHO IS SENT WHICH: the staff\'s card goes to anybody in the portal and to a leader\'s phone, never to an officer\'s phone; the admin\'s card only to a holder of Settings', () => {
  const staffAsks = [
    'kwa nini msimbo wa pamoja unaniomba staff id',
    'tunatumia msimbo mmoja wa ofisi, naingiaje sasa',
    'the sign in asks for my staff id on the shared code',
    'it says enter your staff id, get it from hr',
  ];
  for (const q of staffAsks) {
    for (const [name, who] of [['an agent in the portal', AGENT], ['a leader\'s phone', PHONE_LEADER], ['an admin', ADMIN]])
      assert.ok(ids(who, q).includes(STAFF_CARD), name + ' asking "' + q + '" is sent the card: ' + ids(who, q).join());
    assert.ok(!ids(PHONE_OFFICER, q).includes(STAFF_CARD), 'an officer\'s phone is not sent it: "' + q + '"');
  }
  const adminAsks = [
    'how do I prevent sign in without a staff id for customer service',
    'nataka kuzuia kuingia bila staff id kwa mawakala',
    'where do I name the roles that share one access code',
    'nani anaingia na staff id: wadhifa wenye msimbo mmoja naujaza wapi',
  ];
  for (const q of adminAsks) {
    for (const [name, who] of [['an admin', ADMIN], ['a holder of Settings', SETTINGS]])
      assert.ok(ids(who, q).includes(ADMIN_CARD), name + ' asking "' + q + '" is sent the card: ' + ids(who, q).join());
    // PRIVACY AS MECHANISM: how the rule is switched on is told to the people who can switch it, and to nobody else
    for (const [name, who] of [['an agent', AGENT], ['a leader\'s phone', PHONE_LEADER], ['an officer\'s phone', PHONE_OFFICER]])
      assert.ok(!ids(who, q).includes(ADMIN_CARD), name + ' is not sent the admin\'s card: "' + q + '"');
  }
});

test('every key of the two cards is a phrase, and no other card holds one (a key is a trigger: a shared one weighs less for both cards, and a lone word rides on unrelated questions)', () => {
  for (const id of [STAFF_CARD, ADMIN_CARD]) {
    const c = card(id);
    for (const k of c.keys) {
      assert.ok(k.includes('_'), id + ': "' + k + '" is a phrase, not a lone word');
      assert.deepEqual(K.CARDS.filter(o => o.id !== id && o.keys.includes(k)).map(o => o.id), [], k + ' is held by no other card');
    }
  }
  // the four drafts that tools/claudian-cards-compare.mjs put right before this shipped stay out
  const all = card(STAFF_CARD).keys.concat(card(ADMIN_CARD).keys);
  for (const gone of ['lazimish', 'own_staff_id', 'msimbo_mmoja', 'watu_wengi']) assert.ok(!all.includes(gone), gone + ' rode on an unrelated question and is not a key');
});

test('WHAT THE STAFF\'S CARD SAYS IS WHAT THE DOORS DO: the code and the person\'s own Staff ID, in HOPE Calls and on the portal; no ID, a wrong one, a switched-off one are not let in; ask the GMO or PMO Data', () => {
  const t = card(STAFF_CARD).text;
  for (const part of [/A code several people share/, /once the Admin sets it/, /or any code if all are asked/, /signs in with the code AND their own HR Staff ID/, /in HOPE Calls and on the portal/, /a Staff ID box shows under the code/,
    /No ID, a wrong one or one HR switched off: not let in/, /Ask your GMO or PMO Data/, /On a shared code, requests need no name/]) assert.ok(part.test(t), 'says ' + part);
  // "No ID, a wrong one or one HR switched off": the rule's three refusals, and only those three
  assert.deepEqual(Object.keys(OWN.OWN_ID_WORDS), ['blank', 'unknown', 'inactive']);
  // "Ask your GMO or PMO Data": what the person is told at the door sends them there, in both languages (the owner, 29 Dec 2026)
  for (const w of [OWN.OWN_ID_BLANK, OWN.OWN_ID_UNKNOWN, OWN.OWN_ID_INACTIVE]) assert.ok(/GMO wako au PMO Data/.test(w) && /check with your GMO or PMO Data/i.test(w), 'the door says GMO or PMO Data: ' + w.slice(0, 40));
  // "once the Admin sets it": nobody is named until a role is typed
  assert.deepEqual(OWN.parseOwnIdRoles(''), []);
  // "in HOPE Calls and on the portal": the portal's doors ask the rule in one place, and HOPE Calls' sign-in in its own words
  assert.ok(/await requireOwnId\(supabase, user\);/.test(read('api', '_lib', 'auth.js')), 'the portal\'s doors ask the rule');
  assert.ok(/await requireOwnId\(supabase, user\);/.test(read('api', 'me.js')), 'and so does the sign-in itself');
  assert.ok(/if \(rule\.shared\) throw new Error\(withPmoName\(ownIdWordsFor_\(typedFault\), rule\.pmo\)\);/.test(read('api', '_lib', 'call-core.js')), 'HOPE Calls refuses a shared code in the rule\'s own words');
  // "a Staff ID box shows under the code": the two portal sign-ins carry the hook the one box is drawn under, and HOPE Calls has its own box
  assert.ok(/<input id="code" placeholder="Access code" autocomplete="off" data-secret data-own-id>/.test(read('public', 'app.html')));
  assert.ok(/<input id="code" placeholder="Weka msimbo \/ Enter code" autocomplete="off" data-secret data-upper data-own-id>/.test(read('public', 'home.html')));
  assert.ok(/<input id="regStaffId" /.test(read('public', 'call.html')));
  // "Request screens then know you: no name to pick": a sign-in that carries its own ID is answered as the person, with no list
  assert.ok(/out\('own', o\.row, null, null\)/.test(read('api', '_lib', 'portal-core.js')));
});

test('WHAT THE ADMIN\'S CARD SAYS IS WHAT SETTINGS DOES: the second box of the card "Who signs in with a staff ID", blank = nobody, a name that is no role refused, whoever holds Settings never asked', () => {
  const t = card(ADMIN_CARD).text;
  for (const part of [/Settings, card "Who signs in with a staff ID": second box names the roles that share ONE code/, /after their people have Staff IDs/, /third box Yes: all/, /code \+ own Staff ID \(HOPE Calls, portal\)/,
    /none, unknown or inactive: refused, sent to GMO or PMO Data/, /A non-role is refused/, /Blank = nobody/, /Admins are never asked/]) assert.ok(part.test(t), 'says ' + part);
  const admin = read('public', 'mod', 'admin.js');
  // the card's own name, and the box is its SECOND field, empty by default
  const at = admin.indexOf("{ id:'callStaffId', title:'HOPE Calls: nani anaingia na Staff ID / Who signs in with a staff ID'");
  assert.ok(at > 0, 'the Settings card is named as the helper names it');
  const block = admin.slice(at, admin.indexOf("{ id:'recommendations'", at));
  const first = block.indexOf("key:'CALL_ID_ROLES'"), second = block.indexOf("key:'OWN_ID_ROLES'"), third = block.indexOf("key:'STAFF_ID_EVERYONE'");
  assert.ok(first > 0 && second > first && third > second, 'the roles that share one code are the card\'s second box, and the switch for everybody is its third');
  assert.ok(/\{ key:'OWN_ID_ROLES', label:'[^']*', type:'text', dflt:'',/.test(block), 'and the box is empty until the admin types a role');
  assert.equal(OWN.OWN_ID_KEY, 'OWN_ID_ROLES');
  // "Blank = nobody": an empty box and a dash both name nobody
  assert.deepEqual([OWN.parseOwnIdRoles(''), OWN.parseOwnIdRoles(' '), OWN.parseOwnIdRoles('-')], [[], [], []]);
  // and a role is the role however it is typed (compared in capitals, blanks aside), and no other role
  assert.ok(OWN.ownIdRole(OWN.parseOwnIdRoles('customer service'), 'CUSTOMER SERVICE') && OWN.ownIdRole(OWN.parseOwnIdRoles(' Customer Service , '), 'customer service'));
  assert.ok(!OWN.ownIdRole(OWN.parseOwnIdRoles('customer service'), 'MANAGER'));
  // "A non-role name is refused": the server says which name and that nothing was saved
  const core = read('api', '_lib', 'portal-core.js');
  assert.ok(/if \(p\.key === OWN_ID_KEY\) \{/.test(core) && /There is no role called: /.test(core) && /Type the role as Roles & access spells it\. Nothing was saved\./.test(core));
  // "Admins are never asked": whoever holds Settings and a lost phone's code are never asked; a customer service sign-in is
  assert.equal(OWN.ownIdAsked({ role: 'ADMIN', tabs: ['settings', 'dashboard'] }), false);
  assert.equal(OWN.ownIdAsked({ role: 'OPERATIONS', tabs: ['settings'] }), false, 'a role that Settings is ticked for is never asked either');
  assert.equal(OWN.ownIdAsked({ role: 'CUSTOMER SERVICE', tabs: ['dashboard'] }), true);
  assert.equal(OWN.ownIdAsked({ role: 'FIELD OFFICER', tabs: [], teamCode: true }), true, 'a team\'s code can be asked by the switch for everybody (Part 357), never by the second box');
});

test('THE THREE OLDER CARDS THIS CHANGE REWORDS ARE EXACTLY AS LONG AS THEY WERE, and each says the new true thing', () => {
  const was = { 'calls-leader-staff-id-box': 370, 'hr-request-name-missing': 380, 'admin-team-code-handsets': 368 };
  for (const [id, n] of Object.entries(was)) assert.equal(card(id).text.length, n, id + ' is ' + card(id).text.length + ' characters: its length decides which third card rides with it');
  // HOPE Calls' leader sign-in: a manager types theirs, and so does a person on a code several people share; everybody else once all are asked
  assert.ok(/a manager types their own HR Staff ID, as do those on a shared code; others may leave it empty unless all are asked/.test(card('calls-leader-staff-id-box').text));
  // the request screens: customer service picks a name only while it signs in with the code alone
  assert.ok(/Admins pick a name; Customer service too unless it signed in by Staff ID\./.test(card('hr-request-name-missing').text));
  // who signs in to HOPE Calls with what
  assert.ok(/leaders with an access code \(managers, shared codes, all if asked: Staff ID also\)/.test(card('admin-team-code-handsets').text));
  assert.ok(/needs 4\+ letters or digits; two teams cannot share one/.test(card('admin-team-code-handsets').text), 'and what it said of a team code still stands');
});

test('THE READY ANSWERS (the helper with the AI off): one for everybody, one for the holders of Settings, each found from its own question and never offered to the wrong person', () => {
  const s = entry('staff-id-shared-code'), a = entry('settings-shared-code-roles'), box = entry('leader-staff-id-box');
  assert.ok(s && a && box);
  assert.equal(s.any, true, 'why the sign-in asks for a Staff ID is for everybody, the phone included');
  assert.deepEqual(a.tabs, ['settings'], 'where it is switched on is for the holders of Settings');
  for (const e of [s, a, box]) for (const l of ['sw', 'en']) assert.ok(e[l].a.length <= 420, e.id + ' ' + l + ' is ' + e[l].a.length + ' characters');
  for (const who of [ADMIN, AGENT, PHONE_LEADER, PHONE_OFFICER]) for (const l of ['sw', 'en']) {
    const r = M.faqMatch(who, s[l].q);
    assert.ok(r.best && r.best.id === s.id, 'everybody finds it: ' + JSON.stringify(who) + ' ' + JSON.stringify(r));
  }
  for (const l of ['sw', 'en']) {
    for (const who of [ADMIN, SETTINGS]) { const r = M.faqMatch(who, a[l].q); assert.ok(r.best && r.best.id === a.id, 'a holder of Settings finds it: ' + JSON.stringify(r)); }
    for (const who of [AGENT, PHONE_LEADER, PHONE_OFFICER]) {
      assert.equal(faqAllowed(a, who), false);
      const r = M.faqMatch(who, a[l].q);
      assert.ok(!(r.best && r.best.id === a.id) && !r.near.some(n => n.id === a.id), 'and nobody else is answered from it or offered it: ' + JSON.stringify(who));
    }
  }
  // what they say is what the code does (the same facts as the cards, in both languages)
  assert.ok(/msimbo na Staff ID yao wenyewe, kwenye HOPE Calls na portal/.test(s.sw.a) && /type the code and their own Staff ID, in HOPE Calls and on the portal/.test(s.en.a));
  assert.ok(/muulize GMO wako au PMO Data/.test(s.sw.a) && /ask your GMO or PMO Data/.test(s.en.a), 'what each door says (the owner, 29 Dec 2026)');
  assert.ok(/kisanduku cha pili/.test(a.sw.a) && /the second box/.test(a.en.a));
  assert.ok(/Kisanduku cha tatu, Ndiyo: wote/.test(a.sw.a) && /Third box, Yes: everyone/.test(a.en.a), 'and the switch for everybody is the third');
  assert.ok(/BAADA ya kuwapa watu wake Staff ID/.test(a.sw.a) && /AFTER giving its people their Staff IDs/.test(a.en.a), 'the order of the two steps: the IDs first');
  assert.ok(/wazi = hakuna mtu/.test(a.sw.a) && /blank = nobody/.test(a.en.a));
  assert.ok(/anayefungua Settings haulizwi/.test(a.sw.a) && /whoever opens Settings is never asked/.test(a.en.a));
  // the leader sign-in's older answer names the shared code beside the manager
  assert.ok(/Meneja aandike yake \(na mtu wa msimbo wa pamoja pia\); wengine ni hiari mpaka Admin awatake wote/.test(box.sw.a));
  assert.ok(/A manager types theirs \(so does a shared code's person\); for others it is optional until the Admin asks everyone/.test(box.en.a));
});

test('THE TWO NEW READY ANSWERS TAKE NO QUESTION THAT IS NOT THEIRS: every known question, put to four kinds of person without them and with them, gets the answer it got and is offered neither', () => {
  /* A ready answer's keys are measured, not trusted (handbook Part 163). When these two were first written the phrases "bila staff id" / "no staff id" stood among
     the first one's keys, and it answered two questions about the CALLS REPORT (where an officer who signed in with no staff ID is listed). The measuring was done
     by hand; this is that measuring, kept: the questions of both fixtures and every older answer's own question, as an admin, a leader's phone, an officer's phone
     and a customer service agent in the portal. A later change that makes one of these two the answer to an older question must show here that it meant to. */
  const FIX = JSON.parse(read('test', 'fixtures', 'claudian-faq-questions.json'));
  const CARDQ = JSON.parse(read('test', 'fixtures', 'claudian-cards-questions.json'));
  const NEW = new Set(['staff-id-shared-code', 'settings-shared-code-roles']);
  const OLD = FAQ.filter(e => !NEW.has(e.id));
  assert.equal(FAQ.length - OLD.length, 2);
  const qs = new Set();
  for (const [id, v] of Object.entries(FIX.entries)) if (!NEW.has(id)) for (const q of [...(v.direct || []), ...(v.near || [])]) qs.add(q);
  for (const q of [...FIX.uncovered, ...FIX.offtopic]) qs.add(q);
  for (const r of CARDQ.suite) qs.add(r.q);
  for (const [id, list] of Object.entries(CARDQ.own)) if (id !== STAFF_CARD && id !== ADMIN_CARD) for (const q of list) qs.add(q);
  for (const e of OLD) { qs.add(e.sw.q); qs.add(e.en.q); }
  assert.ok(qs.size > 3000, 'the known questions were found: ' + qs.size);
  for (const q of ['afisa ameingia bila staff id simu zake zinaonekana wapi kwenye ripoti', 'an officer with no staff id is not listed at zero anymore, why'])
    assert.ok(qs.has(q), 'the two questions that were once taken are among them: ' + q);
  const moved = [];
  for (const q of qs) for (const [name, who] of [['admin', ADMIN], ['leader phone', PHONE_LEADER], ['officer phone', PHONE_OFFICER], ['agent', AGENT]]) {
    const was = M.matchFrom(OLD, e => faqAllowed(e, who), q), now = M.matchFrom(FAQ, e => faqAllowed(e, who), q);
    const a = was.best ? was.best.id : null, b = now.best ? now.best.id : null;
    if (a !== b || now.near.some(n => NEW.has(n.id))) moved.push(name + ': ' + JSON.stringify(q).slice(0, 80) + ' ' + a + ' => ' + b + ' | ' + now.near.map(n => n.id).join());
  }
  assert.deepEqual(moved.slice(0, 6), [], moved.length + ' known question(s) changed their ready answer, or are offered a new one');
});

test('STAFF READ NOTHING HERE THEY MUST NOT: not a word of the write-off or of the phone\'s readings, nobody\'s name, code or ID, and no made-up example of an ID', () => {
  const texts = [card(STAFF_CARD).text, card(ADMIN_CARD).text, card('calls-leader-staff-id-box').text, card('hr-request-name-missing').text, card('admin-team-code-handsets').text];
  for (const id of ['staff-id-shared-code', 'settings-shared-code-roles', 'leader-staff-id-box']) for (const l of ['sw', 'en']) texts.push(entry(id)[l].q, entry(id)[l].a);
  for (const t of texts) {
    assert.deepEqual(findWords(t, STAFF_CHECKLIST.filter(([, label]) => label !== 'the rule')), [], 'a word staff must not read: ' + t.slice(0, 60));
    assert.deepEqual(findWords(t, DATA_WORDS), [], 'a word of the phone\'s readings: ' + t.slice(0, 60));
    assert.ok(!/[A-Z]{2,4}\/\d{2,4}\/\d{4}/.test(t), 'no staff ID, real or made up, is written out: ' + t.slice(0, 60));
    assert.ok(!/~/.test(t), 'and the mark that joins a code and an ID inside the page is never shown to a person');
  }
});
