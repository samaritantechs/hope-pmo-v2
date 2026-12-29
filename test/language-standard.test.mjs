/* ONE LANGUAGE AT A TIME, NEVER THE TWO MIXED (handbook Part 338). The owner, 28 Dec 2026:
 *
 *   "Role sorter on Orodha / List at ripoti ya pointing please" ... "At bonus earners too.. the lists are confusing me" ...
 *   "Have the headers in English only and I fact build the Sw and English tables so someone who needs sw the top switch should work.
 *    And that's how simple I'll be determining which vocabs to change" ...
 *   "The language issue is a whole system issue.. so going foward we really have a two language standard that's not mixed but my loan
 *    vocabs in English shouldn't change"
 *
 * THE STANDARD, held here as things that fail:
 *   1. a screen that has been brought over writes English at the core's t('...') and its file holds the Swahili of each phrase in a table
 *      (the core's STR, a module's words_({...})); a phrase asked of t() HAS its Swahili;
 *   2. one English phrase has ONE Swahili in the whole system, whichever file says it;
 *   3. the owner's loan words (tools/language-audit/data/loan-words.json) are the SAME word in both languages;
 *   4. neither side of a table carries the two languages joined, a table is plain data, and what the system fills in ({n}) is in both;
 *   5. the portal opens in English, the top switch gives Swahili, remembers it on the device and draws the screen again (asking first when
 *      something typed on the screen would be cleared);
 *   6. the list card (its title, its search box, its total row, its line underneath) speaks the language chosen, and has a place on its
 *      title line for a screen's own control: the role sorter of the three Weekly bonus lists.
 *
 * The tables are read by tools/language-audit/tables.mjs, the one reader the language audit uses too. Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { readTables, loanWords, loanWordsIn, askedOf, tableFiles, plainLiteral, literalAt, T_HELPERS } from '../tools/language-audit/tables.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const APP = read('public/app.html');
const BONUS = read('public/mod/bonus.js'), POINTS = read('public/mod/points.js'), ACCOM = read('public/mod/accom.js');
const TB = readTables(ROOT);
const LOAN = loanWords(ROOT);
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
/** One top-level function of the core page, as written. */
const topFn = name => { const m = new RegExp('function ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}\\n').exec(APP); assert.ok(m, 'function ' + name + ' is where it was'); return m[0]; };
const oneLine = name => { const m = new RegExp('function ' + name + '\\([^)]*\\)\\{[^\\n]*\\}\\n').exec(APP); assert.ok(m, 'function ' + name + ' is where it was'); return m[0]; };

/* ------------------------------------------------------------------ the tables ------------------------------------------------------------------ */

test('THE TABLES ARE READ: each is plain data (quoted phrases and nothing that runs), in the core page and in the three Weekly bonus files', () => {
  assert.deepEqual(TB.errors, [], 'a table that cannot be read');
  const files = [...new Set(TB.ranges.map(r => r.file))].sort();
  for (const f of ['public/app.html', 'public/mod/accom.js', 'public/mod/bonus.js', 'public/mod/points.js']) assert.ok(files.includes(f), f + ' holds a table');
  assert.ok(TB.entries.length >= 50, 'the phrases of the three lists and the list card: ' + TB.entries.length);
  // the reader itself: a literal with a call, a variable or a sum in it is not a table
  assert.equal(plainLiteral("{ 'Role': 'Wadhifa', sw: { a:'b' } }"), true);
  for (const bad of ["{ 'Role': word() }", "{ 'Role': 'Wad' + 'hifa' }", "{ 'Role': other }", "{ ['Role']: 'x' }", "{ 'Role': `x` }"]) assert.equal(plainLiteral(bad), false, bad + ' is not plain data');
  assert.equal(literalAt("x = { a: '}', b: { c: \"{\" } /* } */ }; y", 4), "{ a: '}', b: { c: \"{\" } /* } */ }", 'braces inside a text or a note do not close the table');
  // the older NAMED messages are the three the core always had; a new phrase is written in English, not given a name
  assert.deepEqual(TB.entries.filter(e => e.named).map(e => e.key).sort(), ['jpgfail', 'nothing', 'saved']);
  // every module that calls words_ guards it: a page left open from before the change can load a new module (the loader fetches /mod/<name>.js?v=BUILD)
  for (const f of tableFiles(ROOT).filter(f => /^public\/mod\//.test(f))) {
    const src = read(f);
    for (const m of src.matchAll(/(^|[^\w$.])words_\(/g)) assert.equal(src.slice(Math.max(0, m.index - 40), m.index + m[1].length).endsWith("if (typeof words_ === 'function') "), true, f + ': a module adds its words only when the core page has words_ (an older page still open shows the English)');
  }
});

test('A PHRASE ASKED OF t() HAS ITS SWAHILI: in the core page and in every module, a text handed to t() (or to a helper that hands it on) is in a table', () => {
  const keys = new Set(TB.entries.map(e => e.key));
  let asked = 0;
  for (const f of tableFiles(ROOT)) {
    for (const a of askedOf(read(f))) {
      asked++;
      assert.ok(keys.has(a.key), f + ': t(' + JSON.stringify(a.key) + ') has no Swahili in any table. Add it to the file\'s words_({...}) (or to a table the screen loads first): a phrase with none shows English under the Swahili switch');
    }
  }
  assert.ok(asked >= 60, 'the scan is looking at the screens it is meant to: ' + asked);
  // The words a screen keeps in a list and asks of t() only when it draws them are in a table too: the Points screen's names of the four sources, its two lists of
  // status words (the card's and the list's) and the labels of its weights. The scan above cannot see them (the bracket holds a name, not a text).
  const kept = name => vm.runInNewContext('(' + new RegExp('\\nvar ' + name + ' = ([\\[{][\\s\\S]*?[\\]}]);\\n').exec(POINTS)[1] + ')');
  const lists = { PT_SRC_: Object.values(kept('PT_SRC_')), PT_STATUS_: Object.values(kept('PT_STATUS_')), PT_STATUS_TABLE_: Object.values(kept('PT_STATUS_TABLE_')), PT_WLABELS_: kept('PT_WLABELS_').map(p => p[1]),
    PT_RLABELS_: kept('PT_RLABELS_').map(p => p[1]), PT_MEASURE_: Object.values(kept('PT_MEASURE_')) };
  assert.deepEqual(Object.values(lists).map(l => l.length), [4, 6, 4, 7, 10, 4], 'the six lists are read whole');
  for (const [list, said] of Object.entries(lists)) for (const w of said) assert.ok(keys.has(w), list + ': "' + w + '" has its Swahili in a table');
  // AND THOSE FOUR ARE ALL THERE IS: in the three Weekly bonus files nothing else asks for a phrase that is not written in the bracket. A new list of words is
  // added to the check above in the same change, or its words show English under the Swahili switch and no comparison of the two drawings can tell (a phrase
  // no table knows reads the same in both, like a name).
  const byName = [];
  for (const src of [BONUS, POINTS, ACCOM]) for (const m of src.matchAll(/(?:^|[^\w$.])(?:t|bonusT_)\(\s*([^'"\s)][^),]*)/g)) byName.push(m[1]);
  assert.deepEqual([...new Set(byName)].sort(), ['PT_MEASURE_[m]', 'PT_SRC_[s]', 'PT_STATUS_TABLE_[r.status]', 'PT_STATUS_[r.status]', 'k', 'p[1]'],
    'k is bonusT_ itself (its own name and the phrase it hands on); p[1] is a label of PT_WLABELS_ or PT_RLABELS_');
  // each helper really hands its first argument to t()
  assert.deepEqual(T_HELPERS, ['bonusT_']);
  assert.match(BONUS, /function bonusT_\(k, o\)\{ return t\(k\)\.replace\(/);
});

test('ONE ENGLISH PHRASE HAS ONE SWAHILI in the whole system: the same phrase in two tables says the same thing', () => {
  const by = new Map();
  for (const e of TB.entries) {
    if (!by.has(e.en)) { by.set(e.en, e); continue; }
    const first = by.get(e.en);
    assert.equal(e.sw, first.sw, JSON.stringify(e.en) + ' is ' + JSON.stringify(first.sw) + ' in ' + first.file + ' and ' + JSON.stringify(e.sw) + ' in ' + e.file + ': one phrase, one Swahili (the owner corrects a word in one place)');
  }
  const keys = new Map();
  for (const e of TB.entries) { if (keys.has(e.key)) assert.equal(e.sw, keys.get(e.key).sw, 'the key ' + JSON.stringify(e.key) + ' twice with two meanings'); else keys.set(e.key, e); }
});

test("THE OWNER'S LOAN WORDS ARE THE SAME WORD IN BOTH LANGUAGES: Sales, Collection and Recovery are never given a Swahili word by a table", () => {
  assert.deepEqual(LOAN, ['Sales', 'Collection', 'Recovery'], 'the list is the owner\'s: a word is added or taken off at their word (the file says so)');
  for (const w of LOAN) assert.match(w, /^[A-Za-z]+$/, 'a loan word is one word');
  let held = 0;
  for (const e of TB.entries) {
    for (const w of loanWordsIn(e.en, LOAN)) {
      held++;
      // the word as the English writes it (its own capitals) stands whole in the Swahili
      for (const m of e.en.matchAll(new RegExp('(?<![A-Za-z])' + w + '(?![A-Za-z])', 'gi'))) {
        assert.match(e.sw, new RegExp('(?<![A-Za-z])' + m[0] + '(?![A-Za-z])'), 'the Swahili of ' + JSON.stringify(e.en) + ' (' + JSON.stringify(e.sw) + ', ' + e.file + ') must keep the loan word "' + m[0] + '" as it is');
      }
    }
  }
  assert.ok(held >= 6, 'the three words and their percentage headers are in the tables: ' + held);
  // and the three headers the owner reads them in
  const sw = Object.fromEntries(TB.entries.map(e => [e.en, e.sw]));
  assert.deepEqual(['Sales', 'Collection', 'Recovery', 'Sales %', 'Collection %', 'Recovery %'].map(k => sw[k]), ['Sales', 'Collection', 'Recovery', 'Sales %', 'Collection %', 'Recovery %']);
  // the reader of loan words: whole words, any case, never a part of another word
  assert.deepEqual(loanWordsIn('Early collection %', LOAN), ['Collection']);
  assert.deepEqual(loanWordsIn('Wholesales and recoveries', LOAN), []);
});

test('NEVER THE TWO MIXED, AND NOTHING LOST: no side of a table joins two languages, what the system fills in is on both sides, and no phrase is its own "Swahili" unless it is all loan words', () => {
  for (const e of TB.entries) {
    const where = ' (' + e.file + ':' + e.line + ')';
    assert.ok(typeof e.sw === 'string' && e.sw.trim() && e.sw === e.sw.trim(), 'a Swahili that says something, with no stray blank: ' + JSON.stringify(e.en) + where);
    assert.ok(typeof e.en === 'string' && e.en.trim() && e.key === e.key.trim(), 'an English that says something: ' + JSON.stringify(e.key) + where);
    assert.ok(!/ \/ /.test(e.sw) && !/ \/ /.test(e.en), 'a side of a table holds ONE language: ' + JSON.stringify(e.en) + ' => ' + JSON.stringify(e.sw) + where);
    assert.ok(!(e.key in {}), JSON.stringify(e.key) + ' is a name every object already has: t() would answer with a function' + where);
    const ph = s => (s.match(/\{\w+\}/g) || []).sort();
    assert.deepEqual(ph(e.sw), ph(e.en), 'the values the system fills in are the same on both sides of ' + JSON.stringify(e.en) + where);
    if (e.sw === e.en) {
      let rest = e.en.replace(/\{\w+\}/g, '');
      for (const w of LOAN) rest = rest.replace(new RegExp('(?<![A-Za-z])' + w + '(?![A-Za-z])', 'gi'), '');
      assert.ok(!/[A-Za-z]/.test(rest), JSON.stringify(e.en) + ' is given as its own Swahili and is not made of loan words' + where);
    }
  }
});

/* ------------------------------------------------------------------ the core page ------------------------------------------------------------------ */

/** The switch's own press, as the page wires it. */
const LANG_CLICK = (/\$\('#langBtn'\)\.onclick = (function\(\)\{[^\n]*\});\n/.exec(APP) || [])[1];
/** The core's language block, run by itself: the table, t(), words_(), applyLang(), langTyped_(), langRedraw_() and the switch's press as written, over stand-ins
    for the page. `fields` are the fields the screen holds; `say` is what the person answers when the page asks. */
function coreLang({ fields = [], say = true, ...over } = {}) {
  assert.ok(LANG_CLICK, 'the switch is wired where it was');
  const strAt = /\bvar STR = \{/.exec(APP);
  const src = 'var STR = ' + literalAt(APP, strAt.index + strAt[0].length - 1) + ';\n' + ['t', 'words_', 'langTyped_', 'langRedraw_'].map(oneLine).join('') + topFn('applyLang') + 'var langClick = ' + LANG_CLICK + ';';
  const stored = {}, log = [], asks = [], looked = [], btn = { textContent: '' };
  const win = { S: { lang: 'en', code: 'CODE1', me: { name: 'SOMEBODY' } }, VC: { store: { points: { rows: [1] } } },
    store: (k, v) => { stored[k] = v; }, $: sel => (sel === '#langBtn' ? btn : null), render: () => log.push('render'), tipShow: () => log.push('tip'),
    document: { querySelectorAll: sel => { looked.push(sel); return fields; } }, confirm: msg => { asks.push(msg); return say; },
    pageBusy_: () => { throw new Error('the switch does not ask pageBusy_: that is the test for a reload nobody asked for, and a press is asked for'); }, ...over };
  vm.createContext(win); vm.runInContext(src, win);
  return { win, stored, log, asks, looked, btn };
}

test('THE PORTAL OPENS IN ENGLISH; the top switch gives Swahili and the device remembers what was CHOSEN under its own key: the start reads that key and stores nothing', () => {
  assert.match(APP, /var S = \{[^;]{0,300}?\blang:'en'/, 'the page starts in English');
  assert.match(APP, /\n  applyLang\(load\('hopeLang2'\)\);\n/, 'and takes what the device remembers');
  assert.ok(!/['"]hopeLang['"]/.test(APP), 'the old key is not read or written any more (the old start wrote its own default there at every opening, so it held nobody\'s choice)');
  const { win, stored, btn } = coreLang();
  win.applyLang(undefined);
  assert.deepEqual([win.S.lang, btn.textContent], ['en', 'SW'], 'nothing remembered: English, and the button offers Swahili');
  win.applyLang('sw');
  assert.deepEqual([win.S.lang, btn.textContent], ['sw', 'EN']);
  for (const odd of ['', 'SW', 'fr', null, 0, {}]) { win.applyLang(odd); assert.equal(win.S.lang, 'en', JSON.stringify(odd) + ' is not Swahili'); }
  // A CHOICE IS STORED WHERE IT IS MADE. Applying a language (the start does it, with what it read) stores nothing: a device that never pressed holds no
  // key and follows whatever the page opens in. The press stores what was chosen, English as much as Swahili.
  assert.deepEqual(stored, {}, 'applying a language stores nothing');
  win.langClick();
  assert.deepEqual(stored, { hopeLang2: 'sw' }, 'the press stores the choice');
  win.langClick();
  assert.deepEqual(stored, { hopeLang2: 'en' }, 'and English chosen is a choice too');
});

test('t() answers in the language chosen: the English as written, its Swahili from the table, the phrase itself where a table has none; words_() adds a screen\'s own', () => {
  const { win } = coreLang();
  assert.deepEqual([win.t('List'), win.t('TOTAL'), win.t('Nothing here yet.'), win.t('Showing {a} of {b}')], ['List', 'TOTAL', 'Nothing here yet.', 'Showing {a} of {b}']);
  assert.deepEqual([win.t('nothing'), win.t('saved')], ['Nothing to download.', 'Saved.'], 'the older named messages');
  win.applyLang('sw');
  assert.deepEqual([win.t('List'), win.t('TOTAL'), win.t('Nothing here yet.'), win.t('Search this list'), win.t('Showing {a} of {b}')], ['Orodha', 'JUMLA', 'Hakuna taarifa.', 'Tafuta kwenye orodha hii', 'Inaonyesha {a} kati ya {b}']);
  assert.deepEqual([win.t('nothing'), win.t('saved')], ['Hakuna cha kupakua.', 'Imehifadhiwa.']);
  assert.equal(win.t('A phrase no table knows'), 'A phrase no table knows', 'no Swahili yet: the English, never a blank');
  // a screen's file adds its words; only its own (nothing inherited is copied)
  const proto = { Inherited: 'Kurithi' }; const mine = Object.create(proto); mine.Role = 'Wadhifa';
  win.words_(mine);
  assert.deepEqual([win.t('Role'), win.t('Inherited')], ['Wadhifa', 'Inherited']);
  win.applyLang('en');
  assert.equal(win.t('Role'), 'Role');
});

test('A DOWNLOAD WITH NOTHING IN IT SAYS SO IN THE LANGUAGE CHOSEN: the list\'s CSV, Excel and JPG and a board\'s download ask t() for the message, none writes it in one language', () => {
  const said = [];
  const { win } = coreLang({ toast: (m, bad) => said.push([m, bad]), BOARDS: {} });
  vm.runInContext(['exportCsv', 'exportXls', 'saveJpg', 'exportBoard'].map(topFn).join(''), win);
  win.S.rows = [];
  const run = () => { said.length = 0; win.exportCsv(); win.exportXls(); win.saveJpg(null); win.exportBoard('no such board', 'xls'); return said.map(x => x[0]); };
  assert.deepEqual(run(), Array(4).fill('Nothing to download.'), 'English as the page opens');
  assert.ok(said.every(x => x[1] === true), 'each said as a refusal');
  win.applyLang('sw');
  assert.deepEqual(run(), Array(4).fill('Hakuna cha kupakua.'), 'Swahili after the switch');
});

test('ONE PRESS OF THE SWITCH DRAWS THE SCREEN AGAIN IN THE OTHER LANGUAGE: what was remembered in the old one is dropped, on every screen, whoever is signed in', () => {
  const a = coreLang();
  a.win.langClick();
  assert.deepEqual([a.win.S.lang, a.stored.hopeLang2, a.btn.textContent, J(a.win.VC.store), a.log, a.asks], ['sw', 'sw', 'EN', {}, ['tip', 'render'], []], 'Swahili: remembered on the device, the remembered screens dropped, the screen drawn again, and nothing asked');
  a.win.langClick();
  assert.deepEqual([a.win.S.lang, a.stored.hopeLang2, a.btn.textContent, a.log], ['en', 'en', 'SW', ['tip', 'render', 'tip', 'render']], 'and back');
  // the sign-in screen has no screen to draw: the choice is still taken and remembered
  const out = coreLang(); out.win.S.code = ''; out.win.S.me = null;
  out.win.langClick();
  assert.deepEqual([out.win.S.lang, out.stored.hopeLang2, out.log], ['sw', 'sw', ['tip']]);
  // IT DOES NOT WAIT FOR A "QUIET" PAGE. pageBusy_ is the page's test before it reloads itself, a thing nobody asked for; a press of the switch IS asked for, and a
  // field in focus or an open drawer must not swallow it. (Until Part 339 that test also counted the sign-in box, which keeps a typed code for the whole visit: asked
  // of it, the switch redrew nothing for anybody who had typed their code. Found in a real browser, 28 Dec 2026.) The stand-in throws if it is ever asked.
  assert.ok(!/pageBusy_/.test(oneLine('langRedraw_') + LANG_CLICK));
});

test('THE SWITCH ASKS FIRST WHEN SOMETHING TYPED WOULD BE CLEARED: a field of the screen that no longer holds what it was drawn with; "No" changes nothing at all', () => {
  const typed = [{ id: 'accomBenchAmount', type: 'number', value: '47000', defaultValue: '40000' }];
  const QUESTION = 'Change the language now? Unsaved typing on this screen will be cleared.';
  const no = coreLang({ fields: typed, say: false });
  no.win.langClick();
  assert.deepEqual([no.win.S.lang, no.stored.hopeLang2, no.btn.textContent, J(no.win.VC.store), no.log, no.asks], ['en', undefined, '', { points: { rows: [1] } }, [], [QUESTION]], 'asked once, in the language on the screen; "No" leaves the language, the device, the button and the screen as they were');
  const yes = coreLang({ fields: typed, say: true });
  yes.win.langClick();
  assert.deepEqual([yes.win.S.lang, yes.log, yes.asks], ['sw', ['tip', 'render'], [QUESTION]], '"Yes": switched and drawn again');
  const sw = coreLang({ fields: typed, say: false }); sw.win.applyLang('sw');
  sw.win.langClick();
  assert.deepEqual([sw.win.S.lang, sw.asks], ['sw', ['Lugha ibadilishwe sasa? Ulichoandika kwenye skrini hii bila kuhifadhi kitafutwa.']], 'a Swahili screen asks in Swahili');
  // what counts as typed: the screen's own fields only, each against what it was drawn with
  const isTyped = fields => { const c = coreLang({ fields }); const r = c.win.langTyped_(); assert.deepEqual(c.looked, ['#view input, #view textarea'], 'only the fields of the screen: never the sign-in box'); return r; };
  assert.equal(isTyped([]), false);
  assert.equal(isTyped([{ id: 'tblQ', type: 'text', value: 'kongowe', defaultValue: '' }]), false, 'the list\'s own search is kept through the redraw: not asked about');
  assert.equal(isTyped([{ id: 'from', type: 'date', value: '2026-12-21', defaultValue: '2026-12-21' }, { id: 'note', type: 'textarea', value: '', defaultValue: '' }]), false, 'fields as they were drawn');
  assert.equal(isTyped([{ id: 'note', type: 'textarea', value: 'half a sentence', defaultValue: '' }]), true);
  assert.equal(isTyped([{ id: 'amount', type: 'number', value: '', defaultValue: '40000' }]), true, 'a box that was emptied is typing too');
  assert.equal(isTyped([{ id: 'tick', type: 'checkbox', checked: true, defaultChecked: false, value: 'on', defaultValue: 'on' }]), true, 'a tick that was not there');
  assert.equal(isTyped([{ id: 'tick', type: 'checkbox', checked: true, defaultChecked: true, value: 'on', defaultValue: 'on' }, { id: 'r', type: 'radio', checked: false, defaultChecked: false, value: 'a', defaultValue: 'a' }]), false);
  assert.equal(isTyped([{ id: 'tblQ', type: 'text', value: 'x', defaultValue: '' }, { id: 'amount', type: 'number', value: '1', defaultValue: '2' }]), true, 'the search beside a typed field: the field counts');
});

/** paintNow_ as written, over stand-ins: what the list card says around a table. */
function listCard(S, lang) {
  const out = { html: '' };
  const strAt = /\bvar STR = \{/.exec(APP);
  const src = 'var STR = ' + literalAt(APP, strAt.index + strAt[0].length - 1) + ';\n' + oneLine('t') + topFn('tableSearchHtml_') + topFn('paintNow_');
  const win = { S: { q: '', rows: [], cols: [{ key: 'a' }], foot: '', lang, ...S }, HEAD: '<head/>', ONROW: null,
    $: () => ({ set innerHTML(v) { out.html = v; } }), sorted: r => r, filtered: () => win.S.shown || win.S.rows, tableHtml: () => '<table/>',
    fold_: (id, title, sub, inner, dot) => '<fold title="' + title + '" sub="' + sub + '">' + inner + '</fold>', esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'),
    groupBar_: () => '', wireTable() {}, wireTableSearch() {}, wireBar() {}, wireOfficerFind() {}, wireForms() {} };
  vm.createContext(win); vm.runInContext(src, win);
  win.paintNow_();
  return out.html;
}

test('THE LIST CARD SPEAKS THE LANGUAGE CHOSEN: its title, its search box and the line under it; and a screen\'s own control stands on the title line, after the title', () => {
  const rows = [{ a: 1 }, { a: 2 }, { a: 3 }];
  const en = listCard({ rows, shown: rows.slice(0, 2), foot: '3 listed', listHead: '<span class="nojpg">SORTER</span>' }, 'en');
  assert.match(en, /<div class="card-h">List<span class="nojpg">SORTER<\/span><span class="sub">2 \/ 3 <button class="btn sm ghost" data-xls="mainCard">Excel<\/button>/, 'the title, the screen\'s control, then the count and the downloads');
  assert.match(en, /<input id="tblQ" placeholder="Search this list" value="">/);
  assert.match(en, /<div class="tblfoot">Showing 2 of 3 · <span>3 listed<\/span><\/div>/, 'the screen\'s own line is a text of its own, so the switch cuts it');
  assert.ok(!/Orodha|Tafuta|Inaonyesha/.test(en), 'no Swahili in the English card');
  const sw = listCard({ rows, shown: rows.slice(0, 2), foot: '3 walioorodheshwa', listHead: '' }, 'sw');
  assert.match(sw, /<div class="card-h">Orodha<span class="sub">2 \/ 3 /);
  assert.match(sw, /placeholder="Tafuta kwenye orodha hii"/);
  assert.match(sw, /<div class="tblfoot">Inaonyesha 2 kati ya 3 · <span>3 walioorodheshwa<\/span><\/div>/);
  assert.ok(!/>List<|Search this list|Showing/.test(sw), 'no English in the Swahili card');
  // a screen that sets no control and no line: the card as it always was
  assert.match(listCard({ rows }, 'en'), /<div class="card-h">List<span class="sub">3 \/ 3 /);
  assert.ok(!/tblfoot/.test(listCard({ rows }, 'en')));
  // a list behind a fold with no name of its own takes the card's
  assert.match(listCard({ rows, foldMain: 'x' }, 'sw'), /<fold title="Orodha" sub="3 \/ 3">/);
  // the table's own two phrases
  const table = topFn('tableHtml');
  assert.match(table, /if \(!rows\.length\) return '<div class="msg">'\+t\('Nothing here yet\.'\)\+'<\/div>';/);
  assert.match(table, /\(i===0\?t\('TOTAL'\):cellHtml\(tot,c\)\)/, 'the total row of the main list is named in the language chosen');
});

test('A SCREEN\'S CONTROL ON THE TITLE LINE IS ITS OWN: go() clears it, a remembered screen brings it back, and a JPG leaves it out', () => {
  assert.match(topFn('go'), /S\.tail=''; S\.listHead='';/, 'another tab does not inherit it');
  assert.match(topFn('snapTake_'), /tail:S\.tail \|\| '', listHead:S\.listHead \|\| '',/, 'kept with the screen');
  assert.match(topFn('snapPut_'), /S\.tail = s\.tail \|\| ''; S\.listHead = s\.listHead \|\| '';/, 'and put back with it');
  assert.match(APP, /clone\.querySelectorAll\('button, \.tblsearch, \.nojpg'\)/, 'a picture of a dropdown is not data');
  assert.ok(/\.card-h\{[^}]*display:flex[^}]*flex-wrap:wrap/.test(APP) && /\.card-h \.sub\{[^}]*margin-left:auto/.test(APP), 'the title line is a row that wraps, the count and the downloads at its far end');
});

/* ------------------------------------------------------------------ the role sorter ------------------------------------------------------------------ */

/** bonus.js in an empty window, with the core's own t() and words_() and the core's own filtered(). */
function bonusWin(lang = 'en') {
  const strAt = /\bvar STR = \{/.exec(APP);
  const core = 'var STR = ' + literalAt(APP, strAt.index + strAt[0].length - 1) + ';\n' + oneLine('t') + oneLine('words_') + topFn('filtered');
  const win = { S: { lang, filters: {}, args: {}, q: '', rows: [], cols: [] }, VIEWS: {}, BOARDS: {}, HEAD: '', ONROW: null,
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    col: (key, label, kind) => ({ key, label, kind }), cellText: () => '' };
  vm.createContext(win); vm.runInContext(core, win); vm.runInContext(BONUS, win);
  return win;
}
const options = html => [...html.matchAll(/<option value="([^"]*)"( selected)?>([^<]*)<\/option>/g)].map(m => [m[1], m[3], !!m[2]]);
const PEOPLE = () => [{ name: 'FIRST OFFICER', role: 'FIELD OFFICER' }, { name: 'THE GMO', role: 'GMO' }, { name: 'THE MANAGER', role: 'MANAGER' }, { name: 'SECOND OFFICER', role: ' FIELD OFFICER ' },
  { name: 'BOTH ROLES', role: 'GMO + MANAGER' }, { name: 'A VISITOR', role: null }, { name: 'ANOTHER VISITOR', role: '' }];

test('THE ROLE SORTER: "All roles" first, then exactly what the Role column says with how many rows say it, in order, the rows with no role last; the numbers add up to the list', () => {
  const win = bonusWin(), rows = PEOPLE();
  const html = win.bonusRoleBox_(rows);
  assert.deepEqual(options(html), [['', 'All roles (7)', false], ['FIELD OFFICER', 'FIELD OFFICER (2)', false], ['GMO', 'GMO (1)', false], ['GMO + MANAGER', 'GMO + MANAGER (1)', false], ['MANAGER', 'MANAGER (1)', false], ['-', '(role not known) (2)', false]]);
  assert.equal(options(html).slice(1).reduce((t, o) => t + Number(/\((\d+)\)$/.exec(o[1])[1]), 0), rows.length, 'every row is under one entry');
  assert.deepEqual(rows.map(r => r.rolef), ['FIELD OFFICER', 'GMO', 'MANAGER', 'FIELD OFFICER', 'GMO + MANAGER', '-', '-'], 'each row carries what the core\'s filter narrows on');
  // the markup: the core's own filter box, named for the label, left out of a picture
  assert.match(html, /^<span class="nojpg" [^>]*><label for="bnRole">Role<\/label><select id="bnRole" data-filter="rolef" [^>]*>/);
  assert.match(html, /<\/select><\/span>$/);
  // an empty list has no sorter
  assert.equal(win.bonusRoleBox_([]), '');
  assert.equal(win.bonusRoleBox_(null), '');
});

test('THE ROLE CHOSEN NARROWS THE LIST BY THE CORE\'S OWN FILTER: the rows of that role and no other, the rows with no role too; "All roles" is everybody', () => {
  const win = bonusWin(), rows = PEOPLE();
  win.bonusRoleBox_(rows);
  win.S.rows = rows;
  const shown = role => { win.S.filters = role ? { rolef: role } : {}; return Array.from(win.filtered()).map(r => r.name); };
  assert.deepEqual(shown(''), rows.map(r => r.name));
  assert.deepEqual(shown('FIELD OFFICER'), ['FIRST OFFICER', 'SECOND OFFICER'], 'a role typed with blanks around it is the same role');
  assert.deepEqual(shown('MANAGER'), ['THE MANAGER'], 'the person who carries two roles is under what their own cell says');
  assert.deepEqual(shown('GMO + MANAGER'), ['BOTH ROLES']);
  assert.deepEqual(shown('-'), ['A VISITOR', 'ANOTHER VISITOR']);
});

test('WHAT IS CHOSEN STAYS IN THE BOX: it is the selected entry when the list is drawn again, and a role that no row of the week shown carries stays there at nought', () => {
  const win = bonusWin();
  win.S.filters = { rolef: 'MANAGER' };
  assert.deepEqual(options(win.bonusRoleBox_(PEOPLE())).filter(o => o[2]), [['MANAGER', 'MANAGER (1)', true]]);
  win.S.filters = { rolef: 'OPM' };
  const o = options(win.bonusRoleBox_(PEOPLE()));
  assert.deepEqual(o.filter(x => x[2]), [['OPM', 'OPM (0)', true]], 'another week: nobody is an OPM there, and the box still says OPM');
  assert.deepEqual(o.map(x => x[0]), ['', 'FIELD OFFICER', 'GMO', 'GMO + MANAGER', 'MANAGER', 'OPM', '-'], 'in its place in the order');
  win.S.filters = { rolef: '-' };
  assert.deepEqual(options(win.bonusRoleBox_([{ name: 'THE GMO', role: 'GMO' }])).filter(x => x[2]), [['-', '(role not known) (0)', true]]);
});

test('THE SORTER IN SWAHILI, AND A ROLE IS DRAWN AS TEXT: the label, "all roles" and "not known" follow the switch; a role is never markup', () => {
  const sw = bonusWin('sw');
  const html = sw.bonusRoleBox_([{ name: 'THE GMO', role: 'GMO' }, { name: 'A VISITOR', role: null }]);
  assert.match(html, /<label for="bnRole">Wadhifa<\/label>/);
  assert.deepEqual(options(html).map(o => o[1]), ['Nyadhifa zote (2)', 'GMO (1)', '(wadhifa haujulikani) (1)']);
  const odd = bonusWin().bonusRoleBox_([{ name: 'X', role: '<b>"A" & B</b>' }]);
  assert.ok(odd.includes('<option value="&lt;b&gt;&quot;A&quot; &amp; B&lt;/b&gt;">&lt;b&gt;&quot;A&quot; &amp; B&lt;/b&gt; (1)</option>') && !/<b>/.test(odd));
});

test('THE THREE LISTS CARRY THE SORTER AND SPEAK ONE LANGUAGE: Points, Earners and both Accommodation lists set it from their rows; their headers, cell words and line underneath are asked of t()', () => {
  assert.match(BONUS, /ONROW = bonusRow_;\n    S\.listHead = bonusRoleBox_\(S\.rows\);/, 'the earners');
  assert.match(POINTS, /ONROW = ptRow_;\n[^\n]*\n    S\.listHead = bonusRoleBox_\(S\.rows\);/, 'the points report');
  assert.equal((ACCOM.match(/S\.listHead = bonusRoleBox_\(rows\);/g) || []).length, 2, 'Finance\'s accommodation list and the supervising view');
  assert.match(ACCOM, /VIEWS\.accom = function\(\)\{\n  return Promise\.all\(\[srv\('accommodationMine', \{\}\), modLoad_\('bonus'\)\]\)\.then\(function\(both\)\{\n    var d = both\[0\];/,
    'every road of the leaders\' tab loads the shared file beside its own first request (the sorter, the shared words and the helper that fills a figure in live there: handbook Part 340)');
  assert.match(ACCOM, /VIEWS\.accomrep = function\(\)\{[\s\S]{0,300}?modLoad_\('bonus'\)/, 'Finance\'s list too');
  assert.match(POINTS, /VIEWS\.pointsrep = function\(\)\{[\s\S]{0,300}?modLoad_\('bonus'\)/, 'and the points report');
  // no column of the three lists is named in two languages any more, and none is named outside t()
  for (const [name, src] of [['bonus.js', BONUS], ['points.js', POINTS], ['accom.js', ACCOM]]) {
    for (const m of src.matchAll(/\bcol\('\w+',\s*('(?:[^'\\]|\\.)*')/g)) assert.fail(name + ': the column ' + m[0] + ' is named by a plain text: ask t() for it, and put its Swahili in the table');
    for (const m of src.matchAll(/\blabel:\s*'((?:[^'\\]|\\.)*)'/g)) assert.fail(name + ': the column label ' + JSON.stringify(m[1]) + ' is a plain text: ask t() for it');
    for (const m of src.matchAll(/S\.foot = '((?:[^'\\]|\\.)+)'/g)) assert.fail(name + ': the line under the list begins with a plain text: ' + m[1].slice(0, 40));
  }
  // the columns as drawn, in each language (the earners' are the weekly bonus Excel's too)
  const labels = lang => { const w = bonusWin(lang); return Array.from(w.bonusCols_([{ word: 'Legend' }]).map(c => c.label)); };
  assert.deepEqual(labels('en'), ['Name', 'Role', 'Sales %', 'Collection %', 'Recovery %', 'Accommodation bonus (TZS)', 'Points from calls', 'Points from everything else', 'Points bonus (TZS)', 'PREMIUM word', 'Total bonus (TZS)', 'Place']);
  assert.deepEqual(labels('sw'), ['Jina', 'Wadhifa', 'Sales %', 'Collection %', 'Recovery %', 'Malazi TZS', 'Pointi za simu', 'Pointi nyingine', 'Bonasi ya pointi TZS', 'Neno la PREMIUM', 'Jumla ya bonasi TZS', 'Timu']);
  for (const l of [...labels('en'), ...labels('sw')]) assert.ok(!/ \/ /.test(l), 'one language in ' + l);
  // a phrase with a figure in it
  const en = bonusWin('en'), sw = bonusWin('sw');
  assert.equal(en.bonusT_('{n} earners', { n: '1,204' }), '1,204 earners');
  assert.equal(sw.bonusT_('{n} earners', { n: '1,204' }), '1,204 waliopata');
  assert.equal(sw.bonusT_('Week {a} \u2192 {b}', { a: '2026-12-07', b: '2026-12-13' }), 'Wiki 2026-12-07 \u2192 2026-12-13');
  assert.equal(en.bonusT_('{n} earners', {}), '{n} earners', 'a figure that was not given is left showing, never a blank');
});
