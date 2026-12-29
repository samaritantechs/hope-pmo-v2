/* CLAUDIAN-PMO KNOWS THE TOP LANGUAGE SWITCH AND THE ROLE BOX OF THE WEEKLY BONUS LISTS (handbook Part 338; the standing order A056: a change that staff will see
   teaches the helper in the same commit).

     "Role sorter on Orodha / List at ripoti ya pointing please" ... "At bonus earners too.. the lists are confusing me" ... "Have the headers in English only and I
      fact build the Sw and English tables so someone who needs sw the top switch should work" ... "going foward we really have a two language standard that's not
      mixed but my loan vocabs in English shouldn't change"                                                                        -- the owner, 28 Dec 2026

   Two cards and two ready answers were added, and three older cards were each given two search words (their texts are untouched). SINCE HANDBOOK PART 340 the language
   card and its ready answer name what follows the switch so far (every screen's list card, the leaders' Accommodation tab and the three Weekly bonus screens, whole) and
   what does not yet (the menu's names and the rest): that sentence is held against the page below, and is brought up to date with every screen that is converted. Held here:
     - that what the helper says is what the page does: each sentence is put beside the page's own line, so a change to the switch or the box that leaves the helper
       saying the old thing fails here;
     - who is sent which: the language card and answer everybody, the phone included since handbook Part 345 gave HOPE Calls its own EN / SW; the box's card and answer
       the holders of either weekly report and nobody else;
     - that a list's NAME never brings the box's card alone: each of the six list names is shared with that list's own card and with nobody else, which is what keeps
       a question about a list with its list;
     - that the ready answers answer their own questions and take nobody else's;
     - that staff read nothing here they must not. */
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
const { FAQ_KEYS } = await import('../api/_lib/claudian-faq-keys.js');

const CORE = read('public', 'app.html'), BONUS = read('public', 'mod', 'bonus.js'), POINTS = read('public', 'mod', 'points.js'), ACCOM = read('public', 'mod', 'accom.js');
const HELPER = read('public', 'mod', 'claudian.js'), CALLPAGE = read('public', 'call.html'), PORTAL = read('api', '_lib', 'portal-core.js');
const UPLOAD = read('public', 'upload.html'), LANGFILE = read('public', 'mod', 'lang.js');
const LOAN = JSON.parse(read('tools', 'language-audit', 'data', 'loan-words.json')).words;

const LANG_CARD = 'admin-language-switch', BOX_CARD = 'hr-weekly-bonus-role-box', LANG_ANSWER = 'language-switch', BOX_ANSWER = 'bonus-role-box';
const card = id => { const c = K.CARDS.find(x => x.id === id); assert.ok(c, 'the card ' + id); return c; };
const entry = id => { const e = FAQ.find(x => x.id === id); assert.ok(e, 'the ready answer ' + id); return e; };

const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
const CLERK = { source: 'portal', allTabs: false, tabs: ['dashboard'], leader: false };                      // on the portal, with neither weekly report
const FINANCE = { source: 'portal', allTabs: false, tabs: ['accomrep'], leader: false };                     // the Accommodation report's tick (it opens all three lists)
const POINTSHOLDER = { source: 'portal', allTabs: false, tabs: ['pointsrep'], leader: false };
const HOPEADMIN = { source: 'portal', allTabs: false, tabs: ['hopeadmin'], leader: false };                  // the Top 50's holder: another screen's role sorter
const PHONE_LEADER = { source: 'call', allTabs: false, tabs: [], leader: true }, PHONE_OFFICER = { source: 'call', allTabs: false, tabs: [], leader: false };
const sent = (who, q) => K.pickCards(who, q).map(c => c.id);

test('THE LANGUAGE SWITCH TEACHING SAYS WHAT THE PAGE DOES: English first, one press for Swahili, remembered, redrawn, asked first when something is typed', () => {
  const c = card(LANG_CARD), e = entry(LANG_ANSWER);
  // the button is in the top bar and names the language a press gives (the owner, 29 Dec 2026)
  assert.match(CORE, /<button class="btn sm ghost" id="langBtn" title="Lugha \/ Language">/, 'the switch is a button of the top bar');
  assert.ok(CORE.includes("var b = $('#langBtn'); if (b) b.textContent = (S.lang === 'sw') ? 'EN' : 'SW';"), 'it names the language it switches to');
  assert.match(c.text, /^SW\/EN = the language you get\. /);
  assert.match(c.text, /Portal: top bar \(/);
  assert.match(e.en.a, /^Press EN \/ SW: on the portal at the top, /); assert.match(e.sw.a, /^Bonyeza EN \/ SW: mfumoni ipo juu; /);
  // English opens first, one press gives Swahili, and the device remembers
  assert.ok(CORE.includes("S.lang = (l === 'sw') ? 'sw' : 'en';"), 'anything but a remembered Swahili is English');
  assert.ok(CORE.includes("applyLang(S.lang === 'sw' ? 'en' : 'sw'); store('hopeLang2', S.lang);") && CORE.includes("applyLang(load('hopeLang2'));"), 'the choice is kept on the device at the press and read back at the start');
  assert.match(CORE, /applyLang\(S\.lang === 'sw' \? 'en' : 'sw'\); store\('hopeLang2', S\.lang\); tipShow\(\); langRedraw_\(\); \};/, 'one press is the other language, kept on the device, and the screen is drawn again');
  assert.match(c.text, /English first, one press for Swahili, the device remembers\./);
  assert.match(e.en.a, /English opens first, one press gives Swahili, and your device remembers it\./);
  assert.match(e.sw.a, /Hufunguka kwa Kiingereza; ukibonyeza unapata Kiswahili, na kifaa hukumbuka\./);
  // the screen is drawn again, and the switch asks first when a field of the screen holds typing
  assert.ok(CORE.includes('function langRedraw_(){ VC.store = {}; if (S.code && S.me) render(); }'), 'what was remembered in the old language is dropped and the screen is asked for again');
  assert.match(CORE, /\$\('#langBtn'\)\.onclick = function\(\)\{ if \(langTyped_\(\) && !confirm\(t\('Change the language now\? Unsaved typing on this screen will be cleared\.'\)\)\) return; /, 'typing on the screen: asked first');
  assert.match(c.text, /\(asks first if typing is unsaved; /);
  assert.match(e.en.a, /On the portal, if something typed is not saved, you are asked first\./);
  assert.match(e.sw.a, /Mfumoni, kama umeandika kitu bila kuhifadhi, unaulizwa kwanza\./);
  // what follows it so far: the list card of every screen (the core draws it through t()) ...
  assert.ok(CORE.includes("'<div class=\"card-h\">' + t('List') + (S.listHead || '')") && CORE.includes("esc(t('Search this list'))") && CORE.includes("(i===0?t('TOTAL'):cellHtml(tot,c))"), 'the list card of every screen is drawn through t()');
  // ... and, since handbook Part 340, the whole of the leaders' Accommodation tab and of the three Weekly bonus screens: the three files that draw those four screens write no
  // text in two languages any more (every word they draw is compared in both languages by test/one-language-screens.test.mjs and, in a real browser, by
  // tools/browser-checks/portal-language-screens.mjs) ...
  assert.ok(CORE.includes("accom:'accom', accomrep:'accom', pointsrep:'points', bonusearn:'bonus',"), 'the four screens are drawn by the three files');
  const codeOf = src => src.replace(/\/\*[\s\S]*?\*\//g, '');                                              // the file without its comments (they quote the owner's two-language words)
  for (const [name, src] of [['bonus.js', BONUS], ['points.js', POINTS], ['accom.js', ACCOM]]) {
    assert.ok(codeOf(src).length > 8000 && codeOf(src).length < src.length, name + ' is read without its comments');
    assert.ok(!/ \/ /.test(codeOf(src)), name + ' writes no text in two languages');
  }
  // ... and, since the one-language switch (public/mod/lang.js), everything else the portal draws: the menu, every screen, its messages and questions, and the Excel and
  // CSV files it saves. The pages that do not load that file do not follow the switch yet, and the helper says so: the day one of them does, this line fails and the
  // helper's sentence is brought up to date in the same commit
  assert.match(CORE, /<script src="\/mod\/lang\.js\?v=[^"]+"><\/script>/, 'the portal loads the switch\'s file');
  assert.match(LANGFILE, /w\.download = function \(blob, name\)/, 'and it rewrites the files the portal saves');
  // HOPE Calls carries the same cutter and its own button, on the sign-in card and beside the search box; the choice is the device's, as on the portal
  assert.ok(CALLPAGE.includes('/*LX-CALLS-BEGIN*/') && !/<script[^>]+src="[^"]*lang\.js/.test(CALLPAGE), 'HOPE Calls carries the cutter itself (nothing more for a phone to fetch)');
  assert.ok(CALLPAGE.includes('<button type="button" class="langBtn onCard" title="Lugha / Language">SW</button>'), 'on the sign-in card');
  assert.match(CALLPAGE, /<input id="listQ"[^\n]*<button type="button" class="langBtn" title="Lugha \/ Language">SW<\/button>/, 'beside the search box');
  assert.ok(CALLPAGE.includes("S.lang = localStorage.getItem('hopeLang2') === 'sw' ? 'sw' : 'en';"), 'English first, the same remembered choice');
  // the Upload page loads the same file and has its own button, top right; the choice is the device's, as everywhere
  assert.ok(UPLOAD.includes('<script src="/mod/lang.js"></script>') && UPLOAD.includes('<button type="button" id="langBtn" class="langBtn" title="Lugha / Language">SW</button>'), 'the Upload page loads it and has the button');
  assert.ok(UPLOAD.includes("try { if (localStorage.getItem('hopeLang2') === 'sw') S.lang = 'sw'; }"), 'English first, the same remembered choice');
  assert.match(c.text, /HOPE Calls: sign-in, search box\. Upload, front menu, loan page: top right\. Printed letters and sent messages do not follow yet\./);
  assert.match(e.en.a, /HOPE Calls: sign-in card or search box; Upload, front menu, HOPE Loan page: top right\./);
  assert.match(e.en.a, /Printed letters and sent messages do not follow yet\./);
  assert.match(e.sw.a, /HOPE Calls: kadi ya kuingia au kando ya utafutaji; Upload, menyu ya mbele na ukurasa wa mkopo: juu kulia\./);
  assert.match(e.sw.a, /Barua za kuchapisha na ujumbe unaotumwa bado\./);
  // the owner's loan words: the helper names exactly the words of the list, in the list's order, in both languages
  assert.ok(LOAN.length >= 2, 'the loan words are read');
  const said = LOAN.slice(0, -1).join(', ');
  assert.ok(c.text.includes(said + ' and ' + LOAN[LOAN.length - 1] + ' stay.'), 'the card names the loan words as the list holds them: ' + LOAN.join(', '));
  assert.ok(e.en.a.includes(said + ' and ' + LOAN[LOAN.length - 1] + ' stay.'), 'the English answer names them');
  assert.ok(e.sw.a.includes(said + ' na ' + LOAN[LOAN.length - 1] + ' hubaki.'), 'the Swahili answer names them, unchanged');
  // the front page's menu and the customer's HOPE Loan page have it too (29 Dec, handbook Part 347)
  const HOME = read('public/home.html'), MKOPO = read('public/mkopo.html');
  for (const [name, src] of [['the front page', HOME], ['the HOPE Loan page', MKOPO]]) assert.ok(src.includes('id="langBtn"'), name + ' has the button');
  // the helper's own panel follows the page's language, and has a button of its own
  assert.ok(CORE.includes("ClaudianPMO.mount({ host: 'portal', z: 38, code: function(){ return S.code; }, lang: function(){ return S.lang; } })"), 'the portal hands the helper its own language');
  assert.match(HELPER, /function hostLang\(\) \{ try \{ return st\.opts && st\.opts\.lang && st\.opts\.lang\(\) === 'en' \? 'en' : 'sw'; \}/, 'the panel reads the page\'s language');
  assert.match(HELPER, /e\.lg\.onclick = function \(\) \{ var h = hostLang\(\); st\.userLang = lang\(\) === 'sw' \? 'en' : 'sw';/, 'and its own button changes it for the sitting');
  assert.match(c.text, /The helper follows it\.$/);
  assert.match(e.en.a, /The helper follows it and has its own SW \/ EN button\.$/); assert.match(e.sw.a, /Msaidizi naye hukifuata, na ana kitufe chake cha SW \/ EN\.$/);
});

test('THE ROLE BOX TEACHING SAYS WHAT THE LISTS DO: where it stands, what it lists, what follows it and what does not, how long a choice lasts', () => {
  const c = card(BOX_CARD), e = entry(BOX_ANSWER);
  // the box stands on the title line of the list card, on the Points list, the Earners list and both Accommodation lists
  assert.ok(CORE.includes("'<div class=\"card-h\">' + t('List') + (S.listHead || '')"), 'the core draws a screen\'s own control after the list\'s title');
  assert.equal((POINTS.match(/S\.listHead = bonusRoleBox_\(S\.rows\);/g) || []).length, 1, 'the Points list');
  assert.equal((BONUS.match(/S\.listHead = bonusRoleBox_\(S\.rows\);/g) || []).length, 1, 'the Earners list');
  assert.equal((ACCOM.match(/S\.listHead = bonusRoleBox_\(rows\);/g) || []).length, 2, 'Finance\'s Accommodation list and the supervising view');
  assert.match(c.text, /^The Weekly bonus lists \(Accommodation, Points, Earners, the supervising view\) have a Role box on the title line: /);
  assert.match(e.en.a, /^On the Accommodation, Points or Earners list, use the Role box on the title line of the list: /);
  assert.match(e.sw.a, /^Kwenye orodha ya Malazi, Pointi au Wanaostahili, tumia kisanduku cha Wadhifa kwenye mstari wa kichwa cha orodha: /);
  // the label and the first choice are the page's own words, in both languages; each role is listed with how many rows say it
  assert.ok(BONUS.includes("'<label for=\"bnRole\">' + esc(t('Role')) + '</label>'") && BONUS.includes("esc(t('All roles')) + ' (' + money((rows || []).length) + ')</option>'"), 'the label, and "All roles" with the size of the list');
  assert.match(BONUS, /'Role': 'Wadhifa'/, 'the Swahili of the label'); assert.match(BONUS, /'All roles': 'Nyadhifa zote'/, 'and of the first choice');
  assert.ok(BONUS.includes("' (' + money(n[k]) + ')</option>'"), 'each role with its count');
  assert.match(c.text, /All roles or one role, with counts \(two roles read GMO \+ MANAGER\)\./);
  assert.match(e.en.a, /all roles, or one role with its count\./); assert.match(e.sw.a, /wote, au wadhifa mmoja na idadi yake\./);
  // an earner who carries two roles is ONE entry, spelt as the Role column spells it (the server joins the roles so)
  assert.ok(PORTAL.includes("role: roles.join(' + ')"), 'the server names a two-role earner "A + B"');
  assert.match(e.en.a, /A person with two roles reads GMO \+ MANAGER\.$/); assert.match(e.sw.a, /Mwenye nyadhifa mbili husomeka GMO \+ MANAGER\.$/);
  // what follows the choice: the box is the core's own filter, so the list, its count, its total row and its own files are the rows shown
  assert.ok(BONUS.includes('<select id="bnRole" data-filter="rolef"'), 'the box is one of the core\'s filter boxes');
  assert.match(CORE, /function exportCsv\(\)\{\s*\n[^\n]*\n\s*var rows = sorted\(filtered\(\)\);/, 'the list\'s own files are the rows shown');
  assert.match(CORE, /function paintNow_\(\)\{\s*\n\s*var rows = sorted\(filtered\(\)\);/, 'and so are the count and the total row');
  assert.match(c.text, /It narrows the list, its count, total row and own Excel, CSV and JPG; /);
  assert.match(e.en.a, /The list, its count, total row and own Excel, CSV and JPG follow your choice; /);
  assert.match(e.sw.a, /Orodha, idadi, safu ya jumla na Excel, CSV na JPG zake hufuata chaguo lako; /);
  // what does not: the counters above the list, and the big report, which asks the server for the whole week again whatever the box says
  assert.match(BONUS, /function bonusExport_\(btn\)\{[\s\S]{0,260}?return srv\('bonusReport', \{ weekOf: S\.args\.weekOf \|\| '' \}\)\.then\(function\(d\)\{[\s\S]{0,260}?BOARDS\.bonusX = bonusBoard_\(d\);/, 'the big report is every earner of the week');
  assert.ok(BONUS.includes("onclick=\"bonusExport_(this)\">' + esc(t('Weekly bonus report (Excel)')) + '</button>'") && BONUS.includes("'Weekly bonus report (Excel)': 'Ripoti ya bonasi za wiki (Excel)'"),
    'the button the helper names, by both of its names (one at a time on the screen since handbook Part 340)');
  assert.match(c.text, /the counters and the Weekly bonus report \(Excel\) stay everyone's\./);
  assert.match(e.en.a, /the counters above and the "Weekly bonus report \(Excel\)" stay for everybody\./);
  assert.match(e.sw.a, /kadi za juu na "Ripoti ya bonasi za wiki \(Excel\)" hubaki za wote\./);
  // how long a choice lasts: the week arrows draw the same screen again (the choice stays); opening a tab starts clean
  assert.match(CORE, /S\.args\.weekOf = d\.toISOString\(\)\.slice\(0, 10\); delete S\.args\.lgWeek;\s*\n\s*render\(\);/, 'a week arrow asks for the same screen again and clears no filter');
  assert.match(CORE, /function go\(view, args\)\{[\s\S]{0,1600}?\n  S\.args = args \|\| \{\}; S\.filters=\{\};/, 'opening a tab forgets the choice');
  assert.match(c.text, /The week arrows keep it\.$/);
  assert.match(e.en.a, /The choice stays when you change the week and ends when you open another tab\./);
  assert.match(e.sw.a, /Chaguo hubaki ukibadilisha wiki, na huisha ukifungua kichupo kingine\./);
});

test('WHO IS SENT WHICH: the language teaching everybody, portal and phone; the box\'s teaching the holders of either weekly report and nobody else', () => {
  const lc = card(LANG_CARD), bc = card(BOX_CARD), le = entry(LANG_ANSWER), be = entry(BOX_ANSWER);
  assert.deepEqual(lc.tabs, []); assert.equal(lc.where, 'both'); assert.equal(lc.leader, false);
  assert.deepEqual(bc.tabs, ['accomrep', 'pointsrep']); assert.equal(bc.where, 'web'); assert.equal(bc.leader, false);
  assert.ok(le.any === true && !le.portal && !le.tabs && !le.call, 'the language answer says who it is for once: everybody');
  assert.deepEqual(be.tabs, ['accomrep', 'pointsrep']); assert.ok(!be.any && !be.portal && !be.call, 'the box\'s answer says who it is for once: the two reports');
  for (const who of [ADMIN, CLERK, FINANCE, POINTSHOLDER, HOPEADMIN, PHONE_LEADER, PHONE_OFFICER]) { assert.equal(K.cardAllowed(lc, who), true); assert.equal(faqAllowed(le, who), true); }
  for (const who of [PHONE_LEADER, PHONE_OFFICER]) { assert.equal(K.cardAllowed(bc, who), false); assert.equal(faqAllowed(be, who), false); }
  for (const who of [ADMIN, FINANCE, POINTSHOLDER]) { assert.equal(K.cardAllowed(bc, who), true); assert.equal(faqAllowed(be, who), true); }
  for (const who of [CLERK, HOPEADMIN]) { assert.equal(K.cardAllowed(bc, who), false, 'not for a person without a weekly report'); assert.equal(faqAllowed(be, who), false); }
  // and the phone's helper speaks the language of the phone's own switch
  assert.match(CALLPAGE, /ClaudianPMO\.mount\(\{ host: 'call'[^\n]*lang: function\(\)\{ return S\.lang === 'sw' \? 'sw' : 'en'; \}/, 'HOPE Calls hands the helper its own language');
});

test('THE CARDS ARE FOUND BY THE WORDS PEOPLE USE, and a list\'s name alone never brings the box\'s card', () => {
  // the language card: the ways a person asks to change it, and that some screens still show both
  for (const q of ['Nabadilishaje lugha ya mfumo?', 'How do I change the language to Swahili?', 'Kwa nini skrini nyingine bado zina lugha mbili?', 'Why do some screens still show both languages?', 'where is the EN / SW button']) {
    for (const who of [ADMIN, CLERK, FINANCE]) assert.ok(sent(who, q).includes(LANG_CARD), JSON.stringify(q) + ' finds the language card: ' + sent(who, q).join(', '));
    for (const who of [PHONE_LEADER, PHONE_OFFICER]) assert.ok(sent(who, q).includes(LANG_CARD), 'on the phone too: ' + q + ': ' + sent(who, q).join(', '));
  }
  // the box's card: the owner's own way of naming it finds it FIRST, with the list's own card beside it
  const own = sent(FINANCE, 'Role sorter kwenye orodha ya pointi inafanyaje kazi?');
  assert.equal(own[0], BOX_CARD, 'the owner\'s words: ' + own.join(', '));
  assert.deepEqual(sent(POINTSHOLDER, 'Role sorter kwenye orodha ya pointi inafanyaje kazi?').slice(0, 2), [BOX_CARD, 'hr-points-report'], 'and the Points report\'s card goes with it');
  for (const q of ['Naonaje wadhifa mmoja tu kwenye orodha ya wanaostahili?', 'Is the role box on the supervising accommodation list too?', 'Why does the role box on the bonus lists show a role with (0)?', 'Kwa nini mwenye nyadhifa mbili anasomeka GMO + MANAGER kwenye kisanduku cha wadhifa?']) {
    assert.ok(sent(FINANCE, q).includes(BOX_CARD), JSON.stringify(q) + ': ' + sent(FINANCE, q).join(', '));
    assert.ok(!sent(CLERK, q).includes(BOX_CARD), 'not for a person without a weekly report: ' + q);
    assert.ok(!sent(PHONE_LEADER, q).includes(BOX_CARD), 'never on the phone: ' + q);
  }
  // A LIST'S NAME IS SHARED, NEVER OWNED: each of the six names is a key of the box's card and of that list's own card and of no other, so it weighs under the line
  // alone (a key two cards hold cannot bring either by itself) and a question about a list stays with its list
  const SHARED = { 'hr-points-report': ['orodha_ya_pointi', 'points_list'], 'hr-weekly-bonus': ['orodha_ya_wanaostahili', 'earners_list'], 'hr-accommodation-report': ['orodha_ya_malazi', 'accom_list'] };
  const box = card(BOX_CARD);
  for (const [sibling, keys] of Object.entries(SHARED)) for (const k of keys) {
    const holders = K.CARDS.filter(x => x.keys.includes(k)).map(x => x.id).sort();
    assert.deepEqual(holders, [BOX_CARD, sibling].sort(), 'the key ' + k + ' is held by the box\'s card and ' + sibling + ' alone');
  }
  const N = K.CARDS.length, twoCards = Math.log(1 + N / 2) / Math.log(1 + N);
  assert.ok(twoCards < K.MIN_CARD_SCORE, 'a key two cards hold weighs ' + twoCards.toFixed(2) + ', under the line of ' + K.MIN_CARD_SCORE);
  for (const q of ['Orodha ya malazi ya wiki inatoka wapi kwa fedha?', 'where is the points list', 'show me the earners list', 'orodha ya pointi iko wapi']) {
    assert.ok(!sent(ADMIN, q).includes(BOX_CARD), 'a list\'s name alone does not bring the box: ' + JSON.stringify(q) + ' -> ' + sent(ADMIN, q).join(', '));
  }
  // the loose words that were measured and taken out stay out (they brought the box to questions about every role of another screen)
  for (const k of ['all_roles', 'nyadhifa_zote']) { assert.ok(!box.keys.includes(k), k + ' is not a key of the box\'s card'); assert.ok(!FAQ_KEYS[BOX_ANSWER].includes(k), 'nor of its ready answer'); }
  for (const k of Object.values(SHARED).flat()) assert.ok(!FAQ_KEYS[BOX_ANSWER].includes(k), 'the ready answer holds no list\'s name: ' + k);
  // another screen's role sorter keeps its own cards: the Top 50's question is not answered with the bonus lists' box
  assert.ok(!sent(HOPEADMIN, 'role sorter ya top 50 inafanya nini').includes(BOX_CARD), 'a holder of Hope Admin alone is never sent the box');
  assert.ok(!sent(ADMIN, 'role sorter ya top 50 inafanya nini').includes(BOX_CARD), 'and the admin is sent the Top 50\'s own cards for it: ' + sent(ADMIN, 'role sorter ya top 50 inafanya nini').join(', '));
  // each card is short enough to ride as the third card of an answer
  for (const c of [card(LANG_CARD), box]) assert.ok(c.text.length <= 340, c.id + ' is ' + c.text.length + ' characters');
});

test('WITH THE AI OFF: each ready answer answers its own two questions, the older answers still answer theirs, and nobody is offered what they may not open', () => {
  const best = (who, q) => { const m = M.faqMatch(who, q); return m && m.best ? m.best.id : null; };
  const offered = (who, q) => { const m = M.faqMatch(who, q); return [m && m.best ? m.best.id : null, ...((m && m.near) || []).map(x => x.id)].filter(Boolean); };
  for (const l of ['sw', 'en']) {
    for (const who of [ADMIN, CLERK, FINANCE]) assert.equal(best(who, entry(LANG_ANSWER)[l].q), LANG_ANSWER, 'the language answer, ' + l);
    for (const who of [ADMIN, FINANCE, POINTSHOLDER]) assert.equal(best(who, entry(BOX_ANSWER)[l].q), BOX_ANSWER, 'the box\'s answer, ' + l);
    for (const who of [CLERK, HOPEADMIN, PHONE_LEADER, PHONE_OFFICER]) assert.ok(!offered(who, entry(BOX_ANSWER)[l].q).includes(BOX_ANSWER), 'the box\'s answer is neither given nor offered to a person without a weekly report, ' + l);
    for (const who of [PHONE_LEADER, PHONE_OFFICER]) assert.equal(best(who, entry(LANG_ANSWER)[l].q), LANG_ANSWER, 'the language answer, on the phone too, ' + l);
    // the neighbours keep their own questions
    assert.equal(best(FINANCE, entry('weekly-bonus')[l].q), 'weekly-bonus', 'the weekly bonus answer still answers its own question, ' + l);
    assert.equal(best(FINANCE, entry('accom-supervise')[l].q), 'accom-supervise', 'the supervising answer still answers its own, ' + l);
    assert.equal(best(HOPEADMIN, entry('top-fifty-role')[l].q), 'top-fifty-role', 'the Top 50\'s sorter still answers its own, ' + l);
  }
  // a question about every role of ANOTHER screen is not answered with the bonus lists' box
  assert.notEqual(best(ADMIN, 'How do I go back to all roles on the Top 50?'), BOX_ANSWER);
  assert.notEqual(best(ADMIN, 'Can one ladder cover all roles?'), BOX_ANSWER);
});

test('STAFF READ NOTHING HERE THEY MUST NOT, and the helper names no person: roles only', () => {
  const texts = [card(LANG_CARD).text, card(BOX_CARD).text];
  for (const id of [LANG_ANSWER, BOX_ANSWER]) for (const l of ['sw', 'en']) texts.push(entry(id)[l].q, entry(id)[l].a);
  for (const t of texts) {
    assert.deepEqual(findWords(t, STAFF_CHECKLIST.filter(([, label]) => label !== 'the rule')), [], 'a word staff must not read: ' + t.slice(0, 60));
    assert.deepEqual(findWords(t, DATA_WORDS), [], 'a word of the phone\'s readings: ' + t.slice(0, 60));
    assert.ok(!/\d{4,}/.test(t), 'no figure of a person or of the company: ' + t.slice(0, 60));
  }
  // the only capitals that could be read as names are the two roles of the example, the words of the buttons, HOPE Calls' own name and the three loan words
  const caps = new Set(texts.join(' ').match(/\b[A-Z]{2,}\b/g) || []);
  assert.deepEqual([...caps].filter(w => !['EN', 'SW', 'HOPE', 'GMO', 'MANAGER', 'CSV', 'JPG'].includes(w)), [], 'an unexpected word in capitals');
});
