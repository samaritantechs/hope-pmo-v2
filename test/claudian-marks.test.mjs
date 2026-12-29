/* CLAUDIAN-PMO KNOWS WHAT WE BUILD (handbook Part 187).

     "See that bro - I thought the agent has knowledge as we spoke"                   (a staff asked what the d mark means and was answered about "Amepigiwa leo")
     "All loans from 1m to 10m are max loans brother, the lower ones 500k-1m medium loans and 200k to 500k small loans"   (a question about a Max loan was refused as "not about HOPE")
     "You could have helped further to spread the message or understanding"           (a question about the red mark beside the d: a vague answer, and the permissions advice under it)
     "This pains me bro"                                                              (the d mark answered as "D.C", with the permissions advice under it)
     "I expected you ask him if [the manager's own name] is wrong"                   (a manager asked to change the name of the previous manager and was told who the manager is)
                                                                                                                                -- the owner, 1 Dec 2026

   And the standing order that came with them: a change that staff will see teaches the helper in the same commit. What is held here: the two marks and the loan sizes are known to the model (in the
   front it always has), to the knowledge cards and to the ready answers, in one set of numbers; the permissions advice goes only under the question that is about the tick; a lone "+" is a word;
   no word of the write-off is in anything staff may read; and when the record on Teams & Staff names somebody else than the leader who is signed in, the answer says what the record holds and the
   system adds the one question and whom to ask, once, word for word. The staff in these tests are made up. */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';
import { findWords, STAFF_WORDS, STAFF_CHECKLIST } from './staff-words.mjs';

delete process.env.ANTHROPIC_API_KEY;
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = await import('../api/_lib/claudian.js');
const P = await import('../api/_lib/claudian-people.js');
const M = await import('../api/_lib/claudian-match.js');
const K = await import('../api/_lib/claudian-cards.js');
const KN = await import('../api/_lib/claudian-knowledge.js');
const { FAQ, APK_URL, PERMISSIONS_HINT } = await import('../api/_lib/claudian-faq.js');

const NOW = Date.parse('2026-12-01T09:00:00Z');
const text = s => ({ content: [{ type: 'text', text: s }], stop_reason: 'end_turn', usage: { input_tokens: 1500, output_tokens: 40, cache_read_input_tokens: 1200, cache_creation_input_tokens: 0 } });
const client = (reply, calls = []) => ({ calls, messages: { create: async req => { calls.push(req); return typeof reply === 'function' ? reply(req, calls.length) : reply; } } });
const teamRow = (team, zone, extra = {}) => ({ team, zone, opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, legal: null, collection: null, ...extra });
const book = (extra = {}) => ({ settings: [{ key: 'CLAUDIAN_AI', value: 'ON' }], teams: [teamRow('KONGOWE', 'DAR CENTER', { manager: 'LEADER ONE' })], performance_records: [], claudian_chats: [], ...extra });
const bookOff = (extra = {}) => book({ settings: [], ...extra });
const OFFICER = (over = {}) => C.callSubject({ name: 'SOME OFFICER', role: 'FIELD OFFICER', is_leader: false, ...over }, { teams: ['KONGOWE'] }, 'dev-1');
const LEADER = (over = {}, teams = ['KONGOWE']) => C.callSubject({ name: 'SOME LEADER', role: 'MANAGER', is_leader: true, ...over }, { teams }, 'dev-2');
const PORTAL = (over = {}) => C.portalSubject({ code: 'SECRET-CODE-1', name: 'SOME LEADER', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['dashboard', 'defexp', 'followup'], ...over });
const ask = (db, subject, q, deps = {}, extra = {}) => C.claudianHandle(db, subject, { op: 'ask', q, lang: 'en', ...extra }, { nowMs: NOW, noGap: true, ...deps });
beforeEach(() => C.resetClaudianForTests());
const pageText = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* =================================== the owner's own questions, as staff typed them =================================== */
const Q_D1 = 'Hii alama ya d inamaana gani kwa baadhi ya wateja';
const Q_D2 = 'Nini maana ya alama D kwenye baaadhi ya wateja';
const Q_RED = 'Kuna alama nyekundu imeongozeka in d pemben ni ya nini';
const Q_MAX = 'Maxloan wanaanza na shilingi ngapi';

test('WITH THE AI ON, A QUESTION ABOUT THE d MARK GETS THE d\'S CARD AND NEVER THE TICK\'S, AND NEVER THE PERMISSIONS ADVICE (the owner\'s two chats of 30 Nov)', async () => {
  for (const q of [Q_D1, Q_D2]) {
    const calls = [];
    const r = await ask(fakeDb(book()), OFFICER(), q, { client: client(text('Alama ya d inaonyesha notisi ya madai.'), calls) }, { lang: 'sw' });
    assert.equal(r.mode, 'ai');
    const m = calls[0].messages[0].content;
    assert.match(m, /A small red circle with a d beside a customer's name or REF on a defaulters list, on the phone or in the portal, means a demand notice has been issued for that REF/, q);
    assert.ok(!/Amepigiwa leo ticks a customer/.test(m), 'the tick\'s card was sent for a question about another mark: ' + q);
    assert.ok(!r.answer.includes(APK_URL) && !r.answer.includes('funga programu kabisa'), 'the permissions advice sits under an answer about the d: ' + q + ' -> ' + r.answer);
    assert.equal(r.answer, 'Alama ya d inaonyesha notisi ya madai.', 'the model\'s own words, and nothing added');
  }
});

test('A QUESTION ABOUT THE RED MARK BESIDE THE d GETS THE EXTRA FOLLOWUP CARD (the owner\'s third chat), and no advice about permissions', async () => {
  const calls = [];
  const r = await ask(fakeDb(book()), LEADER(), Q_RED, { client: client(text('Ni alama ya Ufuatiliaji wa ziada.'), calls) }, { lang: 'sw' });
  const m = calls[0].messages[0].content;
  assert.match(m, /A small red \+ in a circle, the same circle as the d's, beside a customer's name marks Extra followup/);
  assert.ok(!/Amepigiwa leo ticks a customer/.test(m));
  assert.equal(r.answer, 'Ni alama ya Ufuatiliaji wa ziada.');
});

test('THE ADVICE ABOUT PERMISSIONS STILL GOES UNDER A QUESTION ABOUT THE TICK (the owner\'s order of 26 Nov): the fix took it from every question about a mark, not from the one it was ordered for', async () => {
  for (const q of ['nimempigia mteja lakini alama ya Amepigiwa leo haionekani', 'called a customer but the amepigiwa leo mark isnt showing', 'ALAMA YA AMEPIGIWA LEO HAITOKEI NIMEPIGA',
    'simu ikikatika haraka mteja anapata alama?', 'nimepiga namba ya pili ya mteja alama haitoki kwa nn', 'NIMEMPIGIA MTEJA ALAMA HAIJAONEKANA']) {
    const calls = [];
    const r = await ask(fakeDb(book()), OFFICER(), q, { client: client(text('Subiri sync.'), calls) }, { lang: 'sw' });
    // the advice is in the language of the ANSWER: the question's own when its small words say which (Part 200: the one English question here is answered, and advised, in English), else the panel's
    assert.ok(r.answer.includes(PERMISSIONS_HINT[C.questionLang(q) || 'sw']), q + ' -> ' + r.answer);
    assert.equal(M.faqMatch(OFFICER(), q).best.id, 'call-not-ticked', q);
  }
  // and the marks' questions find their own ready answers, not the tick's
  for (const [q, id] of [[Q_D1, 'mark-d'], [Q_D2, 'mark-d'], [Q_RED, 'mark-plus'], ['alama ya + ni nini', 'mark-plus'], ['alama ya + haionekani', null]]) {
    const m = M.faqMatch(OFFICER(), q);
    if (id) assert.equal(m.best && m.best.id, id, q);
    else assert.ok(!(m.best && m.best.id === 'mark-plus'), 'two readings: the mark or the tick; the person chooses: ' + q);
  }
  assert.equal(M.concernHint(OFFICER(), Q_D1, 'sw', 'x'), null);
  assert.equal(M.concernHint(OFFICER(), Q_RED, 'sw', 'x'), null);
  assert.equal(M.concernHint(OFFICER(), 'the d mark', 'en', 'x'), null);
  assert.equal(M.concernHint(OFFICER(), 'ni alama gani hii', 'sw', 'x'), null, 'a question that only touches the tick is offered it as a choice, never given its advice');
  assert.equal(M.concernHint(OFFICER(), 'alama', 'sw', 'x'), null);
});

test('FOUR QUESTIONS ABOUT "REACHED" KEPT THEIR ANSWER WHEN THE CATALOGUE GREW: adding entries nudges the weight of every key two entries share, and one such key fell under the clear-ratio line (a tie, three questions); "reached" carries the word they all hold', () => {
  for (const q of ['kwa nini simu niliyopiga haijahesabiwa kama reached', 'SIMU IKIKATIKA HARAKA INAHESABIWA REACHED', 'simu ikiita tu haipokelewi inahesabiwa kama reached?', 'hii reached asilimia inahesabiwaje']) {
    const m = M.faqMatch(OFFICER(), q);
    assert.equal(m.best && m.best.id, 'reached', q + ' -> ' + JSON.stringify(m));
  }
});

test('"ALAMA" ALONE ANSWERS NOTHING: it is the word for any mark, so it needs a second word (it used to bring the tick\'s answer to every question about a mark)', () => {
  assert.ok(M.FAQ_COMMON.has('alama') && K.COMMON_WORDS.has('alama'), 'an ordinary word for both engines');
  assert.equal(M.faqMatch(OFFICER(), 'alama').best, null);
  assert.equal(M.faqMatch(OFFICER(), 'ni alama gani hii').best, null);
  assert.ok(!K.pickCards({ source: 'call', leader: false }, 'alama gani hii').some(c => c.id === 'calls-tick-amepigiwa-leo'), 'and the tick\'s card is not sent for it either');
  assert.ok(K.pickCards({ source: 'call', leader: false }, 'alama ya Amepigiwa leo haionekani').some(c => c.id === 'calls-tick-amepigiwa-leo'), 'but it is, when the question is about the tick');
});

/* =================================== with the AI off: the ready answers =================================== */
test('WITH THE AI OFF, THE OWNER\'S FOUR QUESTIONS ARE ANSWERED FROM A READY ANSWER THAT SAYS THE RIGHT THING', async () => {
  const get = async q => ask(fakeDb(bookOff()), OFFICER(), q, {}, { lang: 'sw' });
  const d1 = await get(Q_D1), d2 = await get(Q_D2), red = await get(Q_RED), max = await get(Q_MAX);
  assert.equal(d1.mode, 'match'); assert.equal(d1.id, 'mark-d'); assert.match(d1.answer, /notisi ya madai/); assert.match(d1.answer, /Si D\.C wala D\.S/);
  assert.equal(d2.id, 'mark-d');
  assert.equal(red.id, 'mark-plus'); assert.match(red.answer, /mteja wa Ufuatiliaji wa ziada:/);   // the Swahili page's own name for it, and only that one (Part 348) assert.match(red.answer, /kifo, ulemavu wa kudumu, notisi ya madai, broker, kesi mahakamani, kufilisika au hajulikani alipo/);
  assert.equal(max.id, 'loan-sizes'); assert.equal(max.answer, 'Mikopo ya HOPE kwa ukubwa: Max loan TZS 1,000,000 hadi 10,000,000; Medium loan TZS 500,000 hadi 1,000,000; Small loan TZS 200,000 hadi 500,000.');
  for (const r of [d1, d2, red, max]) assert.ok(!r.answer.includes(APK_URL), 'no permissions advice under any of them');
  const en = await ask(fakeDb(bookOff()), OFFICER(), 'What are the Max, Medium and Small loans?', {}, { lang: 'en' });
  assert.equal(en.answer, 'HOPE\'s loans by size: Max loan TZS 1,000,000 to 10,000,000; Medium loan TZS 500,000 to 1,000,000; Small loan TZS 200,000 to 500,000.');
});

test('THE LOAN SIZES ARE ONE SET OF NUMBERS: the glossary the model always has and the ready answer in both languages are made from LOAN_SIZES, and say nothing else', () => {
  const nums = s => (String(s).match(/\d{1,3}(?:,\d{3})+/g) || []).map(x => Number(x.replace(/,/g, '')));
  const want = [...KN.LOAN_SIZES.max, ...KN.LOAN_SIZES.medium, ...KN.LOAN_SIZES.small];
  assert.deepEqual(want, [1000000, 10000000, 500000, 1000000, 200000, 500000], 'the owner\'s own numbers: 1m to 10m, 500k to 1m, 200k to 500k');
  const line = KN.GLOSSARY.split('\n').find(l => l.startsWith('- Loan products by size'));
  assert.deepEqual(nums(line), want, 'the glossary line');
  const e = FAQ.find(x => x.id === 'loan-sizes');
  assert.deepEqual(nums(e.sw.a), want, 'the Swahili answer'); assert.deepEqual(nums(e.en.a), want, 'the English answer');
  assert.match(e.sw.a, /Max loan[^;]*; Medium loan[^;]*; Small loan/); assert.match(e.en.a, /Max loan[^;]*; Medium loan[^;]*; Small loan/);
  for (const t of [e.sw.a, e.en.a, line]) assert.ok(!/maximum|first|new customer|kwanza|mpya/i.test(t), 'no rule about a first loan or a limit is invented: ' + t);
  assert.equal(KN.loanSizesPhrase(), 'Max loan TZS 1,000,000 to 10,000,000; Medium loan TZS 500,000 to 1,000,000; Small loan TZS 200,000 to 500,000');
});

test('A QUESTION ABOUT A MAX LOAN IS NOT REFUSED AS "NOT ABOUT HOPE": the front the model always has names loan products as its subject (the Hope Ai chat of 28 Nov)', () => {
  const p = KN.SYSTEM_PROMPT;
  assert.match(p, /HOPE's own loan products \(Max, Medium, Small\), the marks beside a customer's name/, 'in the scope sentence');
  assert.match(p, /A question about Max, Medium or Small loans is about HOPE's own loans: answer it\./, 'and in the glossary');
  assert.ok(!/maxloan/i.test(p), 'the helper is not given a spelling to refuse');
  // the matcher does not answer the questions about a first loan or a limit, which the owner has not given a rule for
  for (const q of ['what is the maximum loan for a first time customer', 'what is the maximum first loan a new customer can get', 'riba ya mkopo wa biashara ni asilimia ngapi']) assert.equal(M.faqMatch(OFFICER(), q).best, null, q);
});

/* =================================== the marks: one name on the page and in the helper =================================== */
test('THE HELPER CALLS THE TWO MARKS WHAT THE PAGES CALL THEM: the d is "Demand notice" and the + is "Extra followup" (their tooltips), on both pages, and the answers use those words', () => {
  for (const f of ['public/call.html', 'public/app.html']) {
    const t = pageText(f);
    assert.ok(t.includes('title="Notisi ya madai / Demand notice"'), f + ' names the d mark');
    assert.ok(t.includes('title="Ufuatiliaji wa ziada / Extra followup"'), f + ' names the + mark');
  }
  const d = FAQ.find(x => x.id === 'mark-d'), p = FAQ.find(x => x.id === 'mark-plus');
  assert.match(d.en.a, /demand notice/); assert.match(d.sw.a, /notisi ya madai \(demand notice\)/);
  assert.match(p.en.a, /Extra followup/); assert.match(p.sw.a, /Ufuatiliaji wa ziada/); assert.doesNotMatch(p.sw.a, /Extra followup/);   // one language a screen (Part 348)
  assert.match(p.en.a, /small red \+ in a circle/); assert.match(d.en.a, /small red circle with a d/);
  // the d is NOT D.C or D.S: the owner's fourth chat ("This pains me bro") was the d answered as D.C, in all four places the helper could say it
  assert.match(d.en.a, /It is not D\.C or D\.S/); assert.match(d.sw.a, /Si D\.C wala D\.S/);
  assert.match(K.CARDS.find(c => c.id === 'defaulters-notice-d-mark').text, /It is not D\.C or D\.S/); assert.match(KN.GLOSSARY, /\(it is not D\.C or D\.S\)/);
  const cards = new Map(K.CARDS.map(c => [c.id, c]));
  assert.match(cards.get('defaulters-notice-d-mark').text, /small red circle with a d/); assert.match(cards.get('defaulters-extra-followup-mark').text, /small red \+ in a circle/);
  // the seven boxes of the checklist, in the owner's order, in the helper's words and the page's reasons
  const REASONS = ['death', 'permanent disability', 'demand notice', 'debt collector', 'court case', 'bankruptcy', 'disappeared'];
  let at = -1;
  for (const w of REASONS) { const i = p.en.a.indexOf(w, at + 1); assert.ok(i > at, 'the reason "' + w + '" comes in the owner\'s order in the English answer'); at = i; }
  at = -1;
  for (const w of REASONS) { const i = cards.get('defaulters-extra-followup-mark').text.indexOf(w, at + 1); assert.ok(i > at, 'and on the card: ' + w); at = i; }
});

test('NOT ONE WORD OF THE WRITE-OFF IS IN ANYTHING STAFF MAY READ HERE: the two cards, the two ready answers, and the line the model always has (the owner, 30 Nov: "they just know it\'s extra followup")', () => {
  const cards = new Map(K.CARDS.map(c => [c.id, c]));
  const staff = [
    ['the d card', cards.get('defaulters-notice-d-mark').text], ['the + card', cards.get('defaulters-extra-followup-mark').text],
    ['mark-d sw', FAQ.find(x => x.id === 'mark-d').sw.a], ['mark-d en', FAQ.find(x => x.id === 'mark-d').en.a],
    ['mark-plus sw', FAQ.find(x => x.id === 'mark-plus').sw.a], ['mark-plus en', FAQ.find(x => x.id === 'mark-plus').en.a],
    ['mark-plus sw question', FAQ.find(x => x.id === 'mark-plus').sw.q], ['mark-plus en question', FAQ.find(x => x.id === 'mark-plus').en.q],
    ['the marks line of the front', KN.GLOSSARY.split('\n').find(l => l.startsWith('- Marks beside'))],
  ];
  assert.ok(staff.every(([, t]) => typeof t === 'string' && t.length > 40), 'every text exists');
  for (const [what, t] of staff) assert.deepEqual(findWords(t, STAFF_CHECKLIST), [], what + ' says something staff must not read: ' + t);
  assert.deepEqual(findWords(KN.GLOSSARY, STAFF_WORDS), [], 'and nothing in the glossary names the write-off');
  assert.deepEqual(findWords(KN.SYSTEM_PROMPT, STAFF_WORDS), [], 'nor the prompt');
  assert.match(KN.GLOSSARY, /Say nothing more about why a customer is in Extra followup\./);
  assert.ok(cards.get('defaulters-extra-followup-mark').tabs.length === 0 && cards.get('defaulters-notice-d-mark').tabs.length === 0, 'both marks are shown to everybody, so both cards are for everybody');
});

test('THE NEW CARDS AND ANSWERS TOOK NOTHING FROM THE OLD ONES: no key of theirs is a key of another (a key several share weighs less, and one that was enough alone stops being enough: the + card once took "checklist" from the daily checklist\'s card)', () => {
  const own = new Set(['defaulters-notice-d-mark', 'defaulters-extra-followup-mark']);
  const used = new Map();
  for (const c of K.CARDS) for (const k of c.keys) used.set(k, (used.get(k) || []).concat(c.id));
  for (const c of K.CARDS.filter(x => own.has(x.id))) for (const k of c.keys) assert.deepEqual(used.get(k), [c.id], c.id + ' shares the key "' + k + '" with ' + used.get(k).join(', '));
  const ownFaq = new Set(['mark-d', 'mark-plus', 'loan-sizes']);
  const usedFaq = new Map();
  for (const e of FAQ) for (const k of e.keys) usedFaq.set(k, (usedFaq.get(k) || []).concat(e.id));
  for (const e of FAQ.filter(x => ownFaq.has(x.id))) for (const k of e.keys) assert.deepEqual(usedFaq.get(k), [e.id], e.id + ' shares the key "' + k + '" with ' + usedFaq.get(k).join(', '));
  const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
  assert.equal(K.pickCards(ADMIN, 'checklist ya kila siku inatoka wapi na nani anaiweka')[0].id, 'reports-daily-checklist', 'the daily checklist\'s own question still finds its card first');
  assert.equal(K.pickCards(ADMIN, 'mteja amefariki, wapi pa kuweka kifo kwenye kadi')[0], undefined, 'a question about a death is not the + card\'s: no key of death alone brings it');
});

test('A LONE "+" IS A WORD ("alama ya +"): the engines drop every sign, and with it the one thing the question is about; a "+" joined to a word ("2dc+") is as it always was', () => {
  assert.deepEqual(K.wordsOf('alama ya + ni nini'), ['alama', 'ya', 'plus', 'ni', 'nini']);
  assert.deepEqual(K.wordsOf('(+) na +'), ['plus', 'na', 'plus']);
  assert.deepEqual(K.wordsOf('D.C 2dc+ c++ a+b'), ['d', 'c', '2dc', 'c', 'a', 'b'], 'a plus joined to a word is not a word');
  assert.deepEqual(K.wordsOf('  Nifanye NINI, kama Mteja HAJALIPA?! (Leo) 2dc+ '), ['nifanye', 'nini', 'kama', 'mteja', 'hajalipa', 'leo', '2dc']);
  assert.equal(M.faqMatch(OFFICER(), 'alama ya + ni nini').best.id, 'mark-plus');
  assert.equal(M.faqMatch(OFFICER(), 'what does + mean beside a name').best.id, 'mark-plus');
  assert.equal(M.faqMatch(OFFICER(), '+ ni nini').best.id, 'mark-plus');
  assert.ok(K.pickCards({ source: 'call', leader: false }, 'alama ya + ni nini').some(c => c.id === 'defaulters-extra-followup-mark'));
  assert.equal(M.faqMatch(OFFICER(), 'mteja mwenye 2dc+ anaitwa nani').best, null, 'a D.C question with a joined plus is not the mark');
});

/* =================================== the record and the person disagree =================================== */
const sheet = (rows) => rows.map(([team, extra]) => teamRow(team, 'MWANZA', extra));

test('CLASH: a manager, a GMO or an OPM is signed in for teams whose sheet names somebody else in that role, and nobody else is read for one', () => {
  const rows = sheet([['ALPHA', { manager: 'OLD ONE' }], ['BETA', { manager: 'OLD ONE' }], ['GAMMA', { manager: 'OTHER TWO' }], ['DELTA', { manager: 'NEW LEADER' }], ['OUTSIDE', { manager: 'NOT MINE' }]]);
  const who = (role, name = 'NEW LEADER', teams = ['ALPHA', 'BETA', 'GAMMA', 'DELTA']) => ({ role, name, teams });
  const c = P.clashOf(who('MANAGER'), rows);
  assert.equal(c.col, 'manager'); assert.equal(c.label, 'Manager');
  assert.deepEqual(c.held, [{ name: 'OLD ONE', teams: ['ALPHA', 'BETA'] }, { name: 'OTHER TWO', teams: ['GAMMA'] }], 'the name that holds most teams first; the asker\'s own team is not a clash');
  assert.deepEqual(c.teams, ['ALPHA', 'BETA', 'GAMMA']); assert.equal(c.more, 0);
  assert.ok(!JSON.stringify(c).includes('NOT MINE'), 'a team that is not the person\'s own is never read');
  // the same person, spelled shorter or longer, is the same person (the leaders sync\'s own test), in any case and with accents
  for (const spelled of ['NEW LEADER', 'new leader', 'NEW LEADER ZED', 'LEADER NEW', 'Néw Leader']) assert.equal(P.clashOf(who('MANAGER', 'NEW LEADER', ['ALPHA']), sheet([['ALPHA', { manager: spelled }]])), null, spelled);
  assert.notEqual(P.clashOf(who('MANAGER', 'NEW LEADER', ['ALPHA']), sheet([['ALPHA', { manager: 'NEW PERSON' }]])), null, 'a name that differs in a word is another person');
  // the three roles and the two aliases the sheet\'s own rule knows; any other role has no column to contradict
  assert.equal(P.clashOf(who('GMO', 'ME', ['ALPHA']), sheet([['ALPHA', { gmo: 'SOMEONE' }]])).col, 'gmo');
  assert.equal(P.clashOf(who('OPM', 'ME', ['ALPHA']), sheet([['ALPHA', { opm: 'SOMEONE' }]])).col, 'opm');
  assert.equal(P.clashOf(who('OPERATIONS MANAGER', 'ME', ['ALPHA']), sheet([['ALPHA', { opm: 'SOMEONE' }]])).col, 'opm');
  assert.equal(P.clashOf(who('BRANCH MANAGER', 'ME', ['ALPHA']), sheet([['ALPHA', { manager: 'SOMEONE' }]])).col, 'manager');
  assert.equal(P.clashOf(who('  manager ', 'ME', ['ALPHA']), sheet([['ALPHA', { manager: 'SOMEONE' }]])).col, 'manager', 'a role is read in any case');
  for (const role of ['AREA MANAGER', 'FIELD OFFICER', 'CREDIT ANALYST', 'ADMIN', '', null, 'GMO MANAGER']) assert.equal(P.clashOf(who(role, 'ME', ['ALPHA']), sheet([['ALPHA', { manager: 'SOMEONE', gmo: 'SOMEONE' }]])), null, String(role));
  // nobody named is "no leader named", which the LEADERS line already says: not a clash
  assert.equal(P.clashOf(who('MANAGER', 'ME', ['ALPHA']), sheet([['ALPHA', { manager: null }]])), null);
  assert.equal(P.clashOf(who('MANAGER', 'ME', ['ALPHA']), sheet([['ALPHA', { manager: 'NO MANAGER' }]])), null, 'a placeholder names nobody');
  assert.equal(P.clashOf(who('MANAGER', 'ME', ['ALPHA']), sheet([['ALPHA', { manager: '(UNASSIGNED)' }]])), null);
  // no name, no teams (the admin), no rows: nothing to say
  assert.equal(P.clashOf({ role: 'MANAGER', name: '', teams: ['ALPHA'] }, rows), null);
  assert.equal(P.clashOf({ role: 'MANAGER', name: 'ME', teams: null }, rows), null);
  assert.equal(P.clashOf({ role: 'MANAGER', name: 'ME', teams: [] }, rows), null);
  for (const bad of [null, undefined, 'x', 5, {}]) assert.equal(P.clashOf(who('MANAGER'), bad), null);
  assert.equal(P.clashOf(null, rows), null); assert.equal(P.clashOf(undefined, rows), null);
});

test('CLASH IS CUT TO WHAT A LINE CAN CARRY: two names, three teams each, and the rest counted', () => {
  const rows = sheet([['T1', { manager: 'A ONE' }], ['T2', { manager: 'A ONE' }], ['T3', { manager: 'A ONE' }], ['T4', { manager: 'A ONE' }], ['T5', { manager: 'B TWO' }], ['T6', { manager: 'C THREE' }], ['T7', { manager: 'D FOUR' }]]);
  const c = P.clashOf({ role: 'MANAGER', name: 'ME', teams: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] }, rows);
  assert.equal(P.CLASH_TEAMS, 3); assert.equal(P.CLASH_NAMES, 2);
  assert.deepEqual(c.held, [{ name: 'A ONE', teams: ['T1', 'T2', 'T3'] }, { name: 'B TWO', teams: ['T5'] }]);
  assert.equal(c.more, 2, 'two more names are counted, not named');
  assert.deepEqual(c.teams, ['T1', 'T2', 'T3'], 'the teams written in the line are at most three');
  assert.equal(KN.CTX.clash(c), 'CLASH: this person is signed in as Manager of T1, T2, T3, but Teams & Staff names A ONE (T1, T2, T3); B TWO (T5) in its Manager column (and 2 more), not this person.');
});

const CONTACTS = [{ key: 'CLAUDIAN_CONTACT_PMO_DATA', value: 'PETER' }, { key: 'CLAUDIAN_CONTACT_ADMIN', value: 'GRACE' }];
const clashBook = (extra = {}) => book({ settings: [{ key: 'CLAUDIAN_AI', value: 'ON' }, ...CONTACTS], teams: [teamRow('SENGEREMA', 'MWANZA', { manager: 'PREVIOUS MANAGER' })], ...extra });
const NEW_MGR = () => LEADER({ name: 'NEW MANAGER', role: 'MANAGER' }, ['SENGEREMA']);

test('THE RECORD AND THE PERSON DISAGREE (the owner\'s fifth chat): the model is told, says what the record holds, and the SYSTEM adds the one question and whom to ask, word for word, once', async () => {
  const calls = [];
  const r = await ask(fakeDb(clashBook()), NEW_MGR(), 'Kubadiri jina la Manager aliepita', { client: client(text('Manager wa SENGEREMA kwenye Teams & Staff ni PREVIOUS MANAGER.'), calls) }, { lang: 'sw' });
  const m = calls[0].messages[0].content;
  assert.match(m, /LEADERS named on this person's own 1 team on Teams & Staff[^\n]*Manager: PREVIOUS MANAGER \(SENGEREMA\)/);
  assert.match(m, /CLASH: this person is signed in as Manager of SENGEREMA, but Teams & Staff names PREVIOUS MANAGER \(SENGEREMA\) in its Manager column, not this person\./);
  assert.equal(r.answer, 'Manager wa SENGEREMA kwenye Teams & Staff ni PREVIOUS MANAGER.\n\nJe, jina hilo kwenye Teams & Staff limepitwa na wakati? Ikiwa ndiyo, mwombe PMO Data (PETER) au Admin (GRACE) alibadilishe.');
  assert.equal((r.answer.match(/\?/g) || []).length, 1, 'exactly one question');
});

test('THE SAME, IN ENGLISH, WITH THE MODEL\'S OWN QUESTION CUT AND THE SYSTEM\'S KEPT; the chat\'s note says a clash was in the context', async () => {
  const db = fakeDb(clashBook());
  const r = await ask(db, NEW_MGR(), 'Who is the manager of my team?', { client: client(text('PREVIOUS MANAGER is the manager of SENGEREMA. Is that wrong?')) });
  assert.equal(r.answer, 'PREVIOUS MANAGER is the manager of SENGEREMA.\n\nIs that name on Teams & Staff out of date? If so, ask PMO Data (PETER) or the Admin (GRACE) to change it.');
  assert.equal((r.answer.match(/\?/g) || []).length, 1, 'the model\'s own closing question went (the owner\'s order of 25 Nov), the system\'s one stays');
  const row = db._dump('claudian_chats').find(x => x.mode === 'ai');
  assert.match(row.note, /people: 1/); assert.match(row.note, /clash: manager/);
  assert.equal(C.clashNote('en', { pmoData: '', admin: '' }), 'Is that name on Teams & Staff out of date? If so, ask PMO Data or the Admin to change it.', 'with no names typed in Settings');
  assert.equal(C.clashNote('sw', { pmoData: 'PETER', admin: '' }), 'Je, jina hilo kwenye Teams & Staff limepitwa na wakati? Ikiwa ndiyo, mwombe PMO Data (PETER) au Admin alibadilishe.');
});

test('A PORTAL PERSON IS READ THE SAME WAY; AND NOTHING IS ADDED when the person is the one the record names, when it is another way of writing their name, when the question is not about people, when the person is not that kind of leader, or when the model has already said whom to ask', async () => {
  const same = async (sheetName, subject, q, reply = 'PREVIOUS MANAGER is the manager.', book0 = clashBook) => {
    const calls = [];
    const r = await ask(fakeDb(book0({ teams: [teamRow('SENGEREMA', 'MWANZA', { manager: sheetName })] })), subject, q, { client: client(text(reply), calls) });
    return { r, ctx: calls[0].messages[0].content };
  };
  const portalMgr = PORTAL({ name: 'NEW MANAGER', role: 'MANAGER', teams: ['SENGEREMA'] });
  let o = await same('PREVIOUS MANAGER', portalMgr, 'Who is my manager?');
  assert.match(o.ctx, /CLASH: this person is signed in as Manager of SENGEREMA/); assert.match(o.r.answer, /Is that name on Teams & Staff out of date\?/);
  o = await same('NEW MANAGER', portalMgr, 'Who is my manager?');
  assert.ok(!/CLASH/.test(o.ctx) && !/out of date/.test(o.r.answer), 'the record names the person: nothing to say'); assert.match(o.ctx, /Manager: NEW MANAGER \(this person\)/);
  o = await same('NEW MANAGER ZED', portalMgr, 'Who is my manager?');
  assert.ok(!/CLASH/.test(o.ctx) && !/out of date/.test(o.r.answer), 'a longer spelling of the same name is the same person');
  assert.match(o.ctx, /Manager: NEW MANAGER ZED \(this person\)/, 'and is marked as them, as the clash is judged by the same test');
  o = await same('PREVIOUS MANAGER', portalMgr, 'How do I record a promise to pay?');
  assert.ok(!/CLASH/.test(o.ctx) && !/LEADERS/.test(o.ctx) && !/out of date/.test(o.r.answer), 'only a question about people carries the leaders and the clash');
  o = await same('PREVIOUS MANAGER', PORTAL({ name: 'SOME OFFICER', role: 'FIELD OFFICER', teams: ['SENGEREMA'] }), 'Who is my manager?');
  assert.ok(!/CLASH/.test(o.ctx) && !/out of date/.test(o.r.answer), 'an officer has no column on the sheet to contradict');
  o = await same('PREVIOUS MANAGER', PORTAL({ name: 'THE ADMIN', role: 'ADMIN', teams: null }), 'Who is my manager?');
  assert.ok(!/CLASH/.test(o.ctx) && !/out of date/.test(o.r.answer), 'the admin holds every team and is none of them');
  o = await same('PREVIOUS MANAGER', portalMgr, 'Who is my manager?', 'PREVIOUS MANAGER. Ask PMO Data to change it.');
  assert.equal(o.r.answer, 'PREVIOUS MANAGER. Ask PMO Data to change it.', 'the model already named whom to ask: said once');
  const calls = [];
  const refused = await ask(fakeDb(clashBook()), portalMgr, 'Who is my manager?', { client: client({ content: [], stop_reason: 'refusal', usage: { input_tokens: 10, output_tokens: 0 } }, calls) });
  assert.equal(refused.answer, 'I cannot answer that.', 'a refusal is never followed by a question');
  const empty = await ask(fakeDb(clashBook()), portalMgr, 'Who is my manager?', { client: client({ content: [{ type: 'text', text: '' }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 0 } }) });
  assert.equal(empty.answer, 'I cannot answer that.', 'nor is an empty answer');
});

test('THE OWNER\'S QUESTION, WORDED OTHER WAYS, IS STILL A QUESTION ABOUT THE RECORD OF WHO LEADS: asking to change, set or remove a leader\'s name, or naming the one who left, carries the leaders line and the clash', async () => {
  // found on 1 Dec, reading the clash against other wordings of the owner's fifth chat: "change the manager name" and "badilisha meneja wa timu" were not read as questions about people,
  // so the helper had no record to state and nothing to ask about. Measured over the 2,001 questions of the two fixtures before and after: 73 about people, then 76 (three more, all about editing a leader's cell).
  for (const q of ['I want to change the name of the previous manager', 'change the manager name', 'Please update the manager of my team', 'remove the old manager from my team', 'put my name as the manager of my team',
    'Badilisha meneja wa timu yangu', 'weka jina langu kama manager wa timu', 'ondoa meneja aliyepita', 'Kubadiri jina la Manager aliepita', 'meneja wa zamani bado yupo kwenye timu yangu', 'the previous manager is still on my team list']) {
    assert.ok(P.wantsPeople(q), 'a question about the record of who leads: ' + q);
  }
  for (const q of ['How do I record a promise to pay?', 'How do I change my password?', 'change the status of a loan', 'set a reminder for a customer', 'add a note to the customer', 'remove a payment I typed twice',
    'update my phone number', 'Nitaweka vipi ahadi ya malipo?', 'ondoa malipo niliyoandika mara mbili', 'what is the sales target for my team', 'badilisha namba ya simu ya mteja', 'put the customer on the list']) {
    assert.ok(!P.wantsPeople(q), 'not about people, and so no leaders line and no clash: ' + q);
  }
  // through the real handler, for two questions that were not about people before this change: the clash is in the context and the system's question follows the model's answer
  for (const [q, lang, end] of [['I want to change the name of the previous manager', 'en', /Is that name on Teams & Staff out of date\?/], ['Badilisha meneja wa timu yangu', 'sw', /Je, jina hilo kwenye Teams & Staff limepitwa na wakati\?/]]) {
    const calls = [];
    const r = await ask(fakeDb(clashBook()), NEW_MGR(), q, { client: client(text('The Manager column of SENGEREMA on Teams & Staff holds PREVIOUS MANAGER.'), calls) }, { lang });
    assert.match(calls[0].messages[0].content, /CLASH: this person is signed in as Manager of SENGEREMA/, q);
    assert.match(r.answer, end, q);
    assert.equal((r.answer.match(/\?/g) || []).length, 1, 'exactly one question: ' + q);
  }
});

test('WITH THE AI OFF THE CLASH IS NOT READ: a ready answer states a rule, and a question about people with no model is answered by none (nothing is added, nothing is guessed)', async () => {
  const r = await ask(fakeDb(bookOff({ teams: [teamRow('SENGEREMA', 'MWANZA', { manager: 'PREVIOUS MANAGER' })] })), NEW_MGR(), 'Kubadiri jina la Manager aliepita', {}, { lang: 'sw' });
  assert.notEqual(r.mode, 'ai'); assert.ok(!/limepitwa na wakati/.test(r.answer || ''));
});

test('THE PROMPT AND THE LINE ARE THE ONLY PLACES THE CLASH LIVES: a person is never shown a staff name that the record would not already show them', () => {
  // the clash reads the person's OWN teams' rows only, and names only: the same people the LEADERS line names (claudian-people.js); a team of another person is never read
  const rows = sheet([['MINE', { manager: 'THE RECORD' }], ['ELSEWHERE', { manager: 'SECRET PERSON', gmo: 'SECRET GMO' }]]);
  const c = P.clashOf({ role: 'MANAGER', name: 'ME', teams: ['MINE'] }, rows);
  const line = KN.CTX.clash(c);
  assert.ok(line.includes('THE RECORD') && !/SECRET/.test(line + JSON.stringify(c)));
  const l = P.leadersOf({ role: 'MANAGER', name: 'ME', teams: ['MINE'] }, rows, 'who is my manager');
  assert.ok(!/SECRET/.test(JSON.stringify(l)));
});
