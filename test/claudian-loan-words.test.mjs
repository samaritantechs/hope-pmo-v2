/* CLAUDIAN-PMO EXPLAINS A LOAN WORD, IN THE LANGUAGE IT WAS ASKED IN (handbook Part 200).

     "see:" (and under it a Hope Ai chat of 2 Dec: an officer on HOPE Calls asked "Nini maana ya assesment" four times in two minutes. The answers: "'Assesment' is not a term I can find in
      HOPE's rules or screens ... Ask your supervisor or your leader to explain it.", in English; then, three times, the line kept for questions that are not about HOPE)
                                                                                                                                -- the owner, 3 Dec 2026
     "Claudian must be understanding the whole loan language and knowledge not refusing to answer"                              -- the owner, 29 Nov 2026

   REPLAYED FIRST, through the real code: for that question the helper was handed NOTHING about an assessment (no line of the glossary, no card, no ready answer), although "unassessed" and
   "assessed" are the loan system's own stages (the Upload page's list, the phone's search card of an applicant) and the company's own description of how a loan is made says what the visit is
   for; and two of its own rules sent it to refuse ("if none of them answers it, say you do not know that rule"; "for anything else answer only: HOPE PMO tu"). The context said "Language:
   Swahili" and the first answer was in English.

   WHAT IS HELD HERE: the front the model always has says how a loan is made and what the assessment is, in ONE set of words with the ready answer; what a loan word means is always explained
   and never refused; the question's own language is worked out in code (questionLang) and said on the line above the question, and the lines the system adds after the model's words follow it;
   the ready answer answers the question typed the ways people type it, with the AI off; the card says what the phone really shows. The staff in these tests are made up. */
import { blockIn, loadCutter } from '../tools/language-cut/build.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';
import { findWords, STAFF_WORDS } from './staff-words.mjs';

delete process.env.ANTHROPIC_API_KEY;
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const C = await import('../api/_lib/claudian.js');
const M = await import('../api/_lib/claudian-match.js');
const K = await import('../api/_lib/claudian-cards.js');
const KN = await import('../api/_lib/claudian-knowledge.js');
const { FAQ, PERMISSIONS_HINT, faqChoices } = await import('../api/_lib/claudian-faq.js');

const NOW = Date.parse('2026-12-02T12:27:00Z');          // 15:27 in East Africa, the minute of the first refusal
const text = s => ({ content: [{ type: 'text', text: s }], stop_reason: 'end_turn', usage: { input_tokens: 4400, output_tokens: 40, cache_read_input_tokens: 3900, cache_creation_input_tokens: 0 } });
const client = (reply, calls = []) => ({ calls, messages: { create: async req => { calls.push(req); return typeof reply === 'function' ? reply(req, calls.length) : reply; } } });
const teamRow = (team, zone, extra = {}) => ({ team, zone, opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, legal: null, collection: null, ...extra });
const book = (extra = {}) => ({ settings: [{ key: 'CLAUDIAN_AI', value: 'ON' }], teams: [teamRow('TEAM B', 'ZONE X', { manager: 'LEADER ONE' })], performance_records: [], claudian_chats: [], ...extra });
const bookOff = (extra = {}) => book({ settings: [], ...extra });
const OFFICER = (over = {}) => C.callSubject({ name: 'SOME OFFICER', role: 'OFFICER', is_leader: false, ...over }, { teams: ['TEAM B'] }, 'dev-1');
const LEADER = (over = {}, teams = ['TEAM B']) => C.callSubject({ name: 'SOME LEADER', role: 'MANAGER', is_leader: true, ...over }, { teams }, 'dev-2');
const PORTAL = (over = {}) => C.portalSubject({ code: 'SECRET-CODE-1', name: 'SOME CLERK', role: 'HR', teams: ['TEAM B'], tabs: ['advreq'], ...over });
const ask = (db, subject, q, deps = {}, extra = {}) => C.claudianHandle(db, subject, { op: 'ask', q, lang: 'sw', ...extra }, { nowMs: NOW, noGap: true, ...deps });
beforeEach(() => C.resetClaudianForTests());

const Q = 'Nini maana ya assesment';                       // the officer's own words
const ENTRY = FAQ.find(e => e.id === 'loan-steps');
const CARD = K.CARDS.find(c => c.id === 'calls-loan-assessment');
const glossaryLine = () => KN.GLOSSARY.split('\n').find(l => l.startsWith('- How a loan is made'));

/* =================================== the owner's sample, replayed =================================== */
test('THE OWNER\'S SAMPLE, WITH THE AI ON: the model is handed what an assessment is (the front it always has, and the card), and is told to answer in Swahili on the line above the question', async () => {
  assert.ok(ENTRY && CARD, 'the ready answer and the card exist');
  const calls = [], db = fakeDb(book());
  const r = await ask(db, OFFICER(), Q, { client: client(text('Assessment ni ziara ya afisa kwa mwombaji kabla mkopo haujaidhinishwa.'), calls) });
  assert.equal(r.mode, 'ai');
  assert.equal(r.answer, 'Assessment ni ziara ya afisa kwa mwombaji kabla mkopo haujaidhinishwa.', 'the model\'s own words, nothing added');
  const front = calls[0].system[0].text, m = calls[0].messages[0].content;
  assert.ok(front.includes('ASSESSMENT (tathmini): ' + KN.LOAN_STEPS.assessment), 'the front says what the assessment is');
  assert.match(front, /A question about assessment or any of these steps is about HOPE's own work: answer it\./);
  assert.ok(m.includes('\nHOW HOPE WORKS (the system\'s own rules that match this question; use them exactly):\n- ' + CARD.text), 'the card is in the context');
  assert.match(m, /\nDate: 2026-12-02\. Language: Swahili\.\n/);
  assert.ok(m.endsWith('\n\nANSWER LANGUAGE: Swahili (the question below is written in Swahili).\nQUESTION: ' + Q), 'the language is said on the line above the question: ' + m.slice(-160));
  assert.equal((m.match(/QUESTION: /g) || []).length, 1, 'the word QUESTION: stands once, before the question');
  const row = db._dump('claudian_chats').find(x => x.mode === 'ai');
  assert.equal(row.note, 'cards: calls-loan-assessment', 'the owner reads which rule the answer stood on');
  assert.equal(row.lang, 'sw');
});

test('ASKED AGAIN AFTER A REFUSAL (the chat\'s second to fourth questions): the earlier refusal rides as the previous exchange, and the language line still stands between it and the question', async () => {
  const calls = [];
  await ask(fakeDb(book()), OFFICER(), Q, { client: client(text('Assessment ni ziara ya afisa.'), calls) }, { hist: [{ q: Q, a: 'I can only help with HOPE PMO matters.' }] });
  const m = calls[0].messages[0].content;
  const prev = m.indexOf('PREVIOUS EXCHANGE'), lang = m.indexOf('ANSWER LANGUAGE: Swahili'), qn = m.indexOf('QUESTION: ' + Q);
  assert.ok(prev > 0 && lang > prev && qn > lang, 'previous exchange, then the language, then the question: ' + [prev, lang, qn]);
  assert.ok(m.includes('A: I can only help with HOPE PMO matters.'), 'the earlier answer is quoted, in whatever language it was');
});

test('WITH THE AI OFF THE SAME QUESTION IS ANSWERED FROM THE READY ANSWER, typed the ways people type it, for an officer, a leader and a portal person; and it is one of everybody\'s choices', async () => {
  const ways = [Q, 'assessment ni nini', 'what is an assessment', 'tathmini ya mkopo ni nini', 'meaning of asesment', 'unassessed maana yake nini', 'what does assessed mean on a loan',
    'tathimini inafanyika lini', 'ASSESMENT NI NINI', 'hatua za mkopo ni zipi', 'what are the stages of a loan'];
  for (const [who, subject] of [['an officer', OFFICER()], ['a leader on a phone', LEADER()], ['a portal person', PORTAL()]]) {
    for (const q of ways) {
      const r = await ask(fakeDb(bookOff()), subject, q);
      assert.equal(r.mode, 'match', who + ': ' + q + ' -> ' + JSON.stringify(r).slice(0, 200));
      assert.equal(r.id, 'loan-steps', who + ': ' + q);
      assert.equal(r.answer, ENTRY.sw.a, 'in the panel\'s language, as every ready answer is');
    }
    const en = await ask(fakeDb(bookOff()), subject, 'what is an assessment', {}, { lang: 'en' });
    assert.equal(en.answer, ENTRY.en.a);
    assert.ok(faqChoices(subject, 'sw').some(c => c.id === 'loan-steps' && c.q === 'Assessment (tathmini) ya mkopo ni nini?'), who + ' is offered the ready question');
    const tap = await C.claudianHandle(fakeDb(bookOff()), subject, { op: 'faq', id: 'loan-steps', lang: 'en' }, { nowMs: NOW, noGap: true });
    assert.equal(tap.answer, ENTRY.en.a, 'and a tap on it answers');
  }
});

/* =================================== one definition, held to the system's own =================================== */
test('ONE SET OF WORDS: the glossary line and the English ready answer are made from LOAN_STEPS, the Swahili says the same, the stages are the loan system\'s own in their order, and no number is stated', () => {
  const S = KN.LOAN_STEPS;
  assert.deepEqual(S.stages, ['Unassigned', 'Assigned', 'Unassessed', 'Assessed', 'Pending Approval', 'Approved']);
  // the Upload page's own list of loan stages (what the loan system exports), in its order
  const up = read('public/upload.html');
  const at = up.indexOf('<select id="stage">');
  const opts = [...up.slice(at, up.indexOf('</select>', at)).matchAll(/<option value="([a-z_]+)">([^<]+)<\/option>/g)].map(x => [x[1], x[2]]);
  assert.deepEqual(opts.map(o => o[0]), ['unassigned', 'assigned', 'unassessed', 'assessed', 'pending_approval', 'approved'], 'the page\'s stages');
  S.stages.forEach((s, i) => assert.ok(opts[i][1].startsWith(s), 'the page calls stage ' + (i + 1) + ' "' + opts[i][1] + '", the helper "' + s + '"'));
  // and the portal's own pipeline
  const st = /const STAGES = \[([^\]]+)\]/.exec(read('api/_lib/portal-core.js'))[1].split(',').map(x => x.trim().replace(/'/g, ''));
  assert.deepEqual(st.slice(0, 6).map(x => x.replace(/_/g, ' ')), S.stages.map(s => s.toLowerCase()), 'STAGES in portal-core.js');
  // the company's own description of the visit (docs/HOPE-BUSINESS-BRIEF.md, "How a loan is made"): what the helper says the assessment is for is what it says
  const brief = read('docs/HOPE-BUSINESS-BRIEF.md').replace(/\s+/g, ' ');
  assert.ok(brief.includes('**verify the business**') && brief.includes('**check the amount against the business\'s capacity**') && brief.includes('**verify both residences** (customer\'s and guarantor\'s)'), 'the brief still says what the visit is for');
  assert.match(S.assessment, /^the field officer's visit to the applicant before approval, to verify the business, check the amount asked against what the business can carry and verify the customer's and the guarantor's residences, ending in the team's recommendation$/);
  const inOrder = (t, words) => words.reduce((from, w) => { const i = t.indexOf(w, from); assert.ok(i >= 0, '"' + w + '" in order in: ' + t); return i + w.length; }, 0);
  const g = glossaryLine();
  assert.ok(g && g.includes(S.assessment), 'the glossary line carries the definition whole');
  inOrder(g, S.stages);
  assert.ok(ENTRY.en.a.startsWith('The assessment is ' + S.assessment + '.'), 'the English ready answer is made from the same words');
  inOrder(ENTRY.en.a, S.stages); inOrder(ENTRY.sw.a, S.stages);
  for (const w of ['mwombaji', 'biashara', 'kiasi', 'makazi', 'mdhamini', 'pendekezo', 'kabla mkopo haujaidhinishwa']) assert.ok(ENTRY.sw.a.includes(w), 'the Swahili answer says "' + w + '"');
  for (const [what, t] of [['the glossary line', g], ['the Swahili answer', ENTRY.sw.a], ['the English answer', ENTRY.en.a], ['the card', CARD.text]]) {
    assert.ok(!/\d/.test(t), what + ' states a number (which sizes a senior reviews, a fee, a limit are the company\'s to say): ' + t);
    assert.deepEqual(findWords(t, STAFF_WORDS), [], what + ' names what staff are never told of');
  }
  assert.ok(ENTRY.sw.a.length <= 420 && ENTRY.en.a.length <= 420, 'a ready answer stays short');
});

test('THE CARD SAYS WHAT THE PHONE REALLY SHOWS: an applicant found by Search reads Applications (Maombi on a Swahili phone) with the loan system\'s stage, and the sheet has the pin and the comment box for such a row too', () => {
  for (const who of [OFFICER(), LEADER(), PORTAL(), PORTAL({ tabs: [] })]) assert.equal(K.cardAllowed(CARD, who), true, 'everybody may be sent it: ' + who.source);
  assert.deepEqual(CARD.tabs, []); assert.equal(CARD.where, 'both');
  const core = read('api/_lib/call-core.js');
  assert.ok(core.includes("unassigned: 'Maombi', assigned: 'Maombi', unassessed: 'Maombi', assessed: 'Maombi', pending_approval: 'Maombi',"), 'the five stages before approval read Maombi');
  assert.ok(core.includes("note: (STAGE_SEG[stage] || 'Mkopo') + ' \u00b7 ' + stage.replace(/_/g, ' ') + (amt ? ' \u00b7 TZS '"), 'the card\'s note is the segment, the stage and the amount');
  const page = read('public/call.html');
  // Part 348: the card is English, so it says what an English phone shows there; the server's word is Swahili and the phone's cutter gives both
  const CX = loadCutter(blockIn(page));
  assert.equal(CX.cut('Maombi', 'en'), 'Applications'); assert.equal(CX.cut('Maombi', 'sw'), 'Maombi');
  const sheet = page.slice(page.indexOf("return '<div class=\"sheet-card\">'"), page.indexOf('function historyHtml(items){'));
  assert.ok(sheet.includes("+ locIcons_('C') + '</div>'") && sheet.indexOf("locIcons_('C')") < sheet.indexOf('(r.noBook'), 'the pin and the map stand on every sheet, a searched applicant\'s too');
  assert.ok(sheet.includes("'<div class=\"factrow\"><span>Hali / Status</span><b>' + esc(r.note || '') + '</b></div>'"), 'a row of no book shows its note (the stage)');
  assert.ok(sheet.includes('id="fuComment"') && sheet.includes('id="fuSave"'), 'and the comment box is on the sheet');
  for (const w of ['unassigned', 'assigned to a field team', 'unassessed until done, then assessed', 'pending approval', 'approved', 'reads Applications', 'pin the applicant\'s and guarantor\'s place', 'add a comment']) assert.ok(CARD.text.includes(w), 'the card says "' + w + '"');
});

/* =================================== the instructions =================================== */
test('THE INSTRUCTIONS: what a loan word means is always explained and never refused; "I do not know that rule" is for a rule of HOPE; the off-topic line is only for what is about none of it', () => {
  const p = KN.SYSTEM_PROMPT;
  assert.match(p, /You understand loan language \(application\/maombi, assessment\/tathmini, approval\/idhini, disbursement, collateral\/dhamana, guarantor\/mdhamini, interest\/riba, principal, installment\/rejesho, arrears\/deni, penalty\/faini, D\.C, D\.S, expired, chronic, promise to pay, restructuring, demand notice\)\. Never refuse a question about loan work, calling or collecting\./);
  assert.match(p, /"What does X mean\?" about a loan word or a step of a loan: ALWAYS explain it in 1 or 2 plain sentences: HOPE's own meaning when the glossary gives one, otherwise the ordinary meaning in microfinance\./);
  assert.match(p, /A misspelt word is the word it plainly is \(assesment = assessment\)\./);
  assert.match(p, /Never answer it with the "HOPE PMO tu" line, with "not a term I know" or by sending the person to a supervisor\./, 'the three answers the officer got');
  assert.match(p, /Give HOPE's own numbers for it \(a limit, a fee, who approves which size\) only when they are stated here\./, 'and no number is made up for it');
  assert.match(p, /That sentence is for a rule of HOPE \(a number, a limit, a deadline, who approves, how a screen behaves\)\. What a loan word MEANS is not such a rule: see LOAN WORK\./);
  assert.match(p, /what a loan word or a step of a loan means \(application, assessment, approval, disbursement\), and who a person's leaders are/, 'in the scope sentence');
  assert.match(p, /Only for a question that is about none of this answer only: "Naweza kusaidia mambo ya HOPE PMO tu\." \(in Swahili\) or "I can only help with HOPE PMO matters\." \(in English\)\./);
  assert.match(p, /not a general assistant/, 'and it is still not a general assistant');
  assert.match(p, /If none of them answers it, say in one sentence that you do not know that rule/, 'a rule that is not stated is still not guessed');
  assert.match(p, /In the language of the question \(Swahili or English\)\. When a line "ANSWER LANGUAGE" stands above the question, answer wholly in the language it names\. A Swahili question that holds an English term \(assessment, target, report\) is still Swahili: keep the term, answer in Swahili\. If unsure, the language in CONTEXT\./);
  assert.deepEqual(findWords(p, STAFF_WORDS), [], 'and the front still names nothing staff are never told of');
});

/* =================================== the language a question is written in =================================== */
test('THE LANGUAGE OF A QUESTION IS READ OFF ITS OWN SMALL WORDS: Swahili with an English term is Swahili, one English small word alone names nothing, the names of the work are not counted', () => {
  const L = C.questionLang;
  for (const q of [Q, 'assessment ni nini', 'tathmini ni nini', 'team gani leo hawapigi simu kabisa', 'naomba sms ya reminder', 'Simu ya portfolio ni nini?', 'target za timu',
    'kwa nini takwimu hazijasasishwa', 'naomba no ya mteja', 'nifanyeje nikiwa nyuma ya target', 'Namtafutaje mteja?', 'D.C na D.S zinamaanisha nini?', 'alama ya d kwenye mteja ni nini',
    'sync yangu ni red, nifanyeje?', 'Phone ya kampuni imerudishwa, nai-unlock vipi kwenye system?',
    // Part 350: spellings from a month of real questions
    'leo nimepiga ngap', 'Recovery ninini', 'mauzo yalio fanyika jana', 'wateja walio chelewa kesho', 'nitaftie mteja']) assert.equal(L(q), 'sw', q);
  for (const q of ['what is an assessment', 'meaning of assessment', 'what is the Leo list', 'how do I add namba nyingine', 'what is rejesho', 'How many calls did I make today?',
    'why are my figures not updated yet', 'explain deni and rejesho', 'chr stands for what', 'can i take unpaid leave']) assert.equal(L(q), 'en', q);
  for (const q of ['assessment', 'Reached %', 'collecton target pls', 'demand notice conditions', 'recovery pct formula', '', null, undefined, '12345', '???']) assert.equal(L(q), null, String(q));
  // a Swahili sentence can carry ONE English small word inside a borrowed phrase and no small word of its own: that names nothing (it used to be read as English)
  assert.equal(L('bulk reject imeskip requests zimekuwa NOT saved'), null);
  assert.equal(L('why Leo hidden'), null, 'one English small word is not enough either way: the panel\'s language stands');
  // mixed: a language is named only when it leads by two small words
  assert.equal(L('naomba kujua what is PAR'), null);
  assert.equal(L('naomba kujua the target ya timu'), null, 'Swahili leads by ONE small word (naomba, ya against the): not named');
  assert.equal(L('naomba kujua the target ya timu yangu'), 'sw', 'by two: named');
  assert.equal(L('what should i do ili ku improve recovery yangu this week'), 'en');
  // the names of the work and of the lists are not small words: they are borrowed both ways
  for (const w of ['leo', 'kesho', 'simu', 'mteja', 'deni', 'rejesho', 'timu', 'target', 'team', 'report', 'call', 'loan', 'no', 'me', 'we', 'am']) assert.equal(L(w + ' ' + w), null, '"' + w + '" names no language');
  assert.equal(L('NINI MAANA YA ASSESMENT'), 'sw', 'in any case');
  assert.equal(L('Nini   maana\nya assesment?!'), 'sw', 'whatever stands between the words');
});

test('MEASURED ON QUESTIONS SOMEBODY ELSE LABELLED: of the 144 the independent writers called Swahili or English, none is read as the other language and nearly all are decided', () => {
  const FX = JSON.parse(read('test/fixtures/claudian-cards-questions.json'));
  const c = { sw: { right: 0, none: 0, wrong: [] }, en: { right: 0, none: 0, wrong: [] } };
  for (const s of FX.suite) {
    if (s.lang !== 'sw' && s.lang !== 'en') continue;
    const d = C.questionLang(s.q);
    if (d === s.lang) c[s.lang].right++; else if (d === null) c[s.lang].none++; else c[s.lang].wrong.push(s.q);
  }
  assert.deepEqual(c.sw.wrong.concat(c.en.wrong), [], 'a question read as the other language');
  assert.equal(c.sw.right + c.sw.none, 96); assert.equal(c.en.right + c.en.none, 48);
  assert.ok(c.sw.right >= 92, 'Swahili decided: ' + c.sw.right + ' of 96 (measured 95)');
  assert.ok(c.en.right >= 44, 'English decided: ' + c.en.right + ' of 48 (measured 47)');
});

/* =================================== the answer follows the question's language, through the handler =================================== */
const CONTACTS = [{ key: 'CLAUDIAN_CONTACT_PMO_DATA', value: 'PETER' }, { key: 'CLAUDIAN_CONTACT_ADMIN', value: 'GRACE' }];
const clashBook = () => book({ settings: [{ key: 'CLAUDIAN_AI', value: 'ON' }, ...CONTACTS], teams: [teamRow('TEAM B', 'ZONE X', { manager: 'PREVIOUS MANAGER' })] });
const NEW_MGR = () => LEADER({ name: 'NEW MANAGER', role: 'MANAGER' });
const TICK_SW = 'nimempigia mteja lakini alama ya Amepigiwa leo haionekani', TICK_EN = 'called a customer but the amepigiwa leo mark isnt showing';

test('A SWAHILI QUESTION IN A PANEL SET TO ENGLISH IS ANSWERED, AND ADVISED, IN SWAHILI (and the other way round): the context, the line above the question, the advice, the clash question and a refusal all follow the question', async () => {
  // the context and the line above the question
  for (const [panel, q, name] of [['en', Q, 'Swahili'], ['sw', 'what is an assessment', 'English'], ['en', 'what is an assessment', 'English'], ['sw', Q, 'Swahili']]) {
    const calls = [];
    await ask(fakeDb(book()), OFFICER(), q, { client: client(text('x'), calls) }, { lang: panel });
    const m = calls[0].messages[0].content;
    assert.match(m, new RegExp('\\nDate: 2026-12-02\\. Language: ' + name + '\\.\\n'), panel + ' / ' + q);
    assert.ok(m.endsWith('\n\nANSWER LANGUAGE: ' + name + ' (the question below is written in ' + name + ').\nQUESTION: ' + q), panel + ' / ' + q);
  }
  // the advice the owner ordered for the tick (26 Nov), added by the system after the model's words
  let r = await ask(fakeDb(book()), OFFICER(), TICK_SW, { client: client(text('Subiri sync.')) }, { lang: 'en' });
  assert.equal(r.answer, 'Subiri sync.\n\n' + PERMISSIONS_HINT.sw, 'a Swahili question, an English panel: the advice is in Swahili');
  r = await ask(fakeDb(book()), OFFICER(), TICK_EN, { client: client(text('Wait for the sync.')) }, { lang: 'sw' });
  assert.equal(r.answer, 'Wait for the sync.\n\n' + PERMISSIONS_HINT.en, 'an English question, a Swahili panel: the advice is in English');
  // the one question the system asks when the record disagrees with the person (1 Dec)
  r = await ask(fakeDb(clashBook()), NEW_MGR(), 'nani ni meneja wa timu yangu', { client: client(text('Meneja wa TEAM B kwenye Teams & Staff ni PREVIOUS MANAGER.')) }, { lang: 'en' });
  assert.equal(r.answer, 'Meneja wa TEAM B kwenye Teams & Staff ni PREVIOUS MANAGER.\n\nJe, jina hilo kwenye Teams & Staff limepitwa na wakati? Ikiwa ndiyo, mwombe PMO Data (PETER) au Admin (GRACE) alibadilishe.');
  r = await ask(fakeDb(clashBook()), NEW_MGR(), 'who is the manager of my team', { client: client(text('PREVIOUS MANAGER is the manager of TEAM B on Teams & Staff.')) }, { lang: 'sw' });
  assert.equal(r.answer, 'PREVIOUS MANAGER is the manager of TEAM B on Teams & Staff.\n\nIs that name on Teams & Staff out of date? If so, ask PMO Data (PETER) or the Admin (GRACE) to change it.');
  // a refusal of the provider, and an empty answer, are said in the question's language
  const refusal = { content: [], stop_reason: 'refusal', usage: {} };
  assert.equal((await ask(fakeDb(book()), OFFICER(), Q, { client: client(refusal) }, { lang: 'en' })).answer, 'Siwezi kujibu swali hilo.');
  assert.equal((await ask(fakeDb(book()), OFFICER(), 'what is an assessment', { client: client(refusal) }, { lang: 'sw' })).answer, 'I cannot answer that.');
  assert.equal((await ask(fakeDb(book()), OFFICER(), Q, { client: client(text('   ')) }, { lang: 'en' })).answer, 'Siwezi kujibu swali hilo.');
});

test('A QUESTION WHOSE LANGUAGE CANNOT BE TOLD IS AS IT ALWAYS WAS: no line above it, the panel\'s language in the context and in what the system adds; and the chat\'s row keeps the panel\'s language either way', async () => {
  for (const panel of ['sw', 'en']) {
    const calls = [], db = fakeDb(book());
    await ask(db, OFFICER(), 'assessment', { client: client(text('x'), calls) }, { lang: panel });
    const m = calls[0].messages[0].content;
    assert.ok(!m.includes('ANSWER LANGUAGE'), 'no language is named for a question that shows none');
    assert.ok(m.endsWith('\n\nQUESTION: assessment'));
    assert.match(m, new RegExp('Language: ' + (panel === 'en' ? 'English' : 'Swahili') + '\\.'));
    assert.equal(db._dump('claudian_chats').find(x => x.mode === 'ai').lang, panel);
  }
  // the row's language is the PANEL's, whatever language the answer followed (the Hope Ai tab reads it as that)
  const db = fakeDb(book());
  await ask(db, OFFICER(), Q, { client: client(text('x')) }, { lang: 'en' });
  const row = db._dump('claudian_chats').find(x => x.mode === 'ai');
  assert.equal(row.lang, 'en'); assert.equal(row.note, 'cards: calls-loan-assessment', 'and the note carries nothing new');
  // the ready-answer path (the AI off) is the panel's language, as it always was
  const off = await ask(fakeDb(bookOff()), OFFICER(), Q, {}, { lang: 'en' });
  assert.equal(off.answer, ENTRY.en.a);
  // CTX.question itself: only the two languages are ever named
  assert.equal(KN.CTX.question('q', 'sw'), '\n\nANSWER LANGUAGE: Swahili (the question below is written in Swahili).\nQUESTION: q');
  assert.equal(KN.CTX.question('q', 'en'), '\n\nANSWER LANGUAGE: English (the question below is written in English).\nQUESTION: q');
  for (const l of [null, undefined, '', 'fr', 'SW', 1, {}]) assert.equal(KN.CTX.question('q', l), '\n\nQUESTION: q', String(l));
  assert.equal(C.buildUserMessage('CTX', 'q', null), 'CTX\n\nQUESTION: q', 'a caller that names no language gets the message as it always was');
});

/* =================================== the neighbours =================================== */
test('THE NEW ANSWER AND CARD COME FOR THEIR OWN SUBJECT ONLY: neighbouring questions keep what they had, a word that merely holds "asses" brings nothing, and a person\'s own count is not answered by the rule', () => {
  const ids = (who, q) => K.pickCards(who, q).map(c => c.id);
  const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
  for (const q of ['the deadline passes tomorrow what happens', 'training classes za maafisa ni lini', 'masses of customers did not pay', 'what is the Leo list', 'naomba mapishi ya pilau', 'will it rain tomorrow',
    'how do i approve advance requests', 'who approves imprest', 'mkopo wa max ni kiasi gani', 'alama ya d ni nini', 'how do I record a promise to pay']) {
    for (const who of [OFFICER(), LEADER(), ADMIN]) {
      assert.ok(!ids(who, q).includes('calls-loan-assessment'), 'the card came for: ' + q);
      const m = M.faqMatch(who, q);
      assert.ok(!(m.best && m.best.id === 'loan-steps') && !m.near.some(n => n.id === 'loan-steps'), 'the ready answer came for: ' + q);
    }
  }
  assert.equal(M.faqMatch(ADMIN, 'how do i approve advance requests').best.id, 'advance-approve');
  assert.equal(M.faqMatch(OFFICER(), 'mkopo wa max ni kiasi gani').best.id, 'loan-sizes');
  // the person's own count is a figure, never answered by a rule (the guard of Part 163)
  for (const q of ['how many assessments did i do this month', 'how many assessments have i done']) { const m = M.faqMatch(OFFICER(), q); assert.equal(m.best, null, q); assert.equal(m.figure, true, q); }
  // the subject itself, asked every way, finds both
  for (const q of [Q, 'assessment ni nini', 'what does unassessed mean', 'tathmini ya mkopo', 'asesment ni nini']) {
    assert.ok(ids(OFFICER(), q).includes('calls-loan-assessment'), q);
    assert.equal(M.faqMatch(OFFICER(), q).best.id, 'loan-steps', q);
  }
  // the keys: one stem for the word, two for the ways it is typed, and none of them holds another (one word never counts twice)
  for (const keys of [ENTRY.keys, CARD.keys]) {
    for (const k of ['assess', 'assesm', 'asesm', 'tathmini']) assert.ok(keys.includes(k), 'the key ' + k);
    const plain = keys.filter(k => !k.includes('_'));
    for (const a of plain) for (const b of plain) assert.ok(a === b || !b.includes(a), '"' + b + '" holds "' + a + '"');
    assert.ok(!keys.includes('asses'), '"asses" would bring it for passes, classes and masses');
  }
});
