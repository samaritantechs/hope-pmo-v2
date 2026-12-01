/* SEVERAL FILES FOR ONE DECK (handbook Part 188).

     "The og system defaulters list has a max rows 10,000 and we have more defaulters than that.. so we have to pull two files and edit in excel to make
      sure all rows are at same file. The problem is that operation kills time, so at uploading defaulters initial and current allow multiple files
      selection from storage"                                                                                          -- the owner, 1 Dec 2026

   The Upload page lets a person choose several files for Defaulters Initial or Current and joins them, in the browser, into ONE upload: one upload is one
   batch, and a newer upload of a day and kind replaces the older whole, so two uploads would each replace the other. What is held here, with the page's
   own functions lifted out of public/upload.html (so this proves the code that ships, not a copy of it; the real page in a real browser is
   tools/browser-checks/upload-multi-deck.mjs):

     - which types take several files, and that every other type is still one;
     - the sheet of each file is the only one, the one the report's name suggests, or the one called Data: never a guess among several;
     - the parts must have the SAME columns in the same order, and are joined under the first part's header;
     - no customer (REF#) may be in two parts: the day's arrears would be counted twice; a repeat inside ONE file is as the loan system wrote it;
     - nothing is added to the request: the page still has exactly one place that calls /api/upload, and the joined rows go through the one slicer;
     - the new code is plain ASCII (the unicode escapes are written as escapes). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const PAGE = readFileSync(new URL('../public/upload.html', import.meta.url), 'utf8');
const grab = re => { const m = PAGE.match(re); assert.ok(m, 'upload.html no longer contains ' + re + ' -- the extractor needs updating'); return m[0]; };
const LIFTED = [
  grab(/function isDeckType_\(t\)\{[^\n]*\}\n/), grab(/var MAX_DECK_FILES_ = \d+;/), grab(/var REF_HEADERS_ = \[[^\]]*\];/),
  grab(/function deckKey_\(v\)\{[^\n]*\}\n/), grab(/function deckSheetOf_\([\s\S]*?\n\}\n/), grab(/function joinDeckRows_\([\s\S]*?\n\}\n/),
  'return { isDeckType_: isDeckType_, deckSheetOf_: deckSheetOf_, joinDeckRows_: joinDeckRows_, MAX: MAX_DECK_FILES_, REFS: REF_HEADERS_ };',
].join('\n');
const P = new Function(LIFTED)();

const HEAD = ['REF#', 'FULLNAME', 'ARREAS', 'TEAM'];
const part = (name, refs, head = HEAD) => ({ name, rows: [head].concat(refs.map((r, i) => [r, 'CUSTOMER ' + r, 1000 + i, 'TEAM ONE'])) });
const code = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('ONLY THE TWO DECKS TAKE SEVERAL FILES: the summary has its own way of joining its three segments, and every other type is one file', () => {
  const values = [...PAGE.matchAll(/<option value="([a-z0-9-]+)"/g)].map(m => m[1]);
  assert.ok(values.includes('defaulters-current') && values.includes('defaulters-initial') && values.includes('defaulters-summary') && values.length > 20, 'the page lists the types');
  const several = values.filter(v => P.isDeckType_(v));
  assert.deepEqual(several.sort(), ['defaulters-current', 'defaulters-initial']);
  assert.equal(P.isDeckType_('defaulters-summary'), false, 'the summary joins its three segments by their own rule (handleSummaryFiles_), not this one');
  assert.equal(P.isDeckType_(undefined), false); assert.equal(P.isDeckType_(''), false);
  // the file box is told so, and the hint under it is shown only for these two
  const sync = code(grab(/function syncFields\(\)\{[\s\S]*?\n\}\n/));
  assert.ok(sync.includes("$('file').multiple = ($('type').value === 'defaulters-summary' || isDeckType_($('type').value));"), 'the file box takes several files for the summary and the two decks only');
  assert.ok(sync.includes("$('multiHint').classList.toggle('hide', !isDeckType_($('type').value));"), 'the hint is shown for the two decks only');
  assert.match(PAGE, /<div id="multiHint" class="hint hide">[^<]*10,000[^<]*ONE upload\.<\/div>/, 'the hint says why (the 10,000 rows) and that they go as one upload');
});

test('THE SHEET OF EACH FILE: the only one, else the one the report\'s own name suggests, else Data; never a guess among several', () => {
  assert.equal(P.deckSheetOf_(['Sheet1'], null), 'Sheet1', 'a file with one sheet: that sheet');
  assert.equal(P.deckSheetOf_(['Data', 'Filters'], null), 'Data', 'the loan system\'s export: Data and Filters');
  assert.equal(P.deckSheetOf_(['Cover', 'Def Current Monday', 'Def Initial Monday'], 'Def Current Monday'), 'Def Current Monday', 'the suggestion by the report\'s name');
  assert.equal(P.deckSheetOf_(['Data', 'Def Current Monday'], 'Def Current Monday'), 'Def Current Monday', 'the suggestion outranks Data');
  assert.equal(P.deckSheetOf_(['Data', 'Filters'], 'Gone'), 'Data', 'a suggestion that is not a sheet of this file is ignored');
  assert.equal(P.deckSheetOf_(['Call Logs', 'Staff', 'Def Notes'], null), null, 'several sheets and none is clearly the deck: no guess (a portfolio workbook has dozens that carry a REF#)');
  assert.equal(P.deckSheetOf_(['data', 'Filters'], null), null, 'only the sheet called Data, spelt as the loan system spells it');
});

test('TWO PARTS ARE JOINED UNDER THE FIRST PART\'S HEADER, IN ORDER, AND COUNTED', () => {
  const a = part('a.xlsx', ['1', '2', '3']), b = part('b.xlsx', ['4', '5']);
  const r = P.joinDeckRows_([a, b]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.counts, [3, 2]);
  assert.equal(r.rows.length, 1 + 5, 'one header and five customers');
  assert.deepEqual(r.rows[0], HEAD, 'the header once');
  assert.deepEqual(r.rows.slice(1).map(x => x[0]), ['1', '2', '3', '4', '5'], 'in the order the files were chosen');
  assert.deepEqual(r.rows[4], b.rows[1], 'a row of the second part is carried whole');
  const three = P.joinDeckRows_([a, b, part('c.csv', ['6'])]);
  assert.equal(three.ok, true); assert.deepEqual(three.counts, [3, 2, 1]); assert.equal(three.rows.length, 7);
  // a header typed in another case or with spaces is the same header
  const spaced = P.joinDeckRows_([a, { name: 'c.xlsx', rows: [[' ref# ', 'FullName', 'Arreas ', 'team'], ['9', 'X', 1, 'T']] }]);
  assert.equal(spaced.ok, true, 'the same columns in the same order, spelt another way');
  assert.equal(spaced.rows.length, 5);
  // the input is not changed
  assert.equal(a.rows.length, 4); assert.equal(b.rows.length, 3);
});

test('A PART WITH OTHER COLUMNS, OR THE SAME COLUMNS IN ANOTHER ORDER, SENDS NOTHING AND NAMES THE FILE', () => {
  const a = part('a.xlsx', ['1']);
  const other = P.joinDeckRows_([a, part('wrong.xlsx', ['2'], ['REF#', 'FULLNAME', 'BALANCE', 'TEAM'])]);
  assert.equal(other.ok, false); assert.match(other.error, /wrong\.xlsx ina safu tofauti na faili la kwanza \(a\.xlsx\)/); assert.match(other.error, /wrong\.xlsx has different columns from the first file \(a\.xlsx\)/);
  const order = P.joinDeckRows_([a, { name: 'swapped.xlsx', rows: [['FULLNAME', 'REF#', 'ARREAS', 'TEAM'], ['X', '2', 1, 'T']] }]);
  assert.equal(order.ok, false, 'the server matches columns by name but every slice carries the first header: another order would put money under the wrong heading');
  assert.match(order.error, /swapped\.xlsx/);
  const fewer = P.joinDeckRows_([a, { name: 'short.csv', rows: [['REF#', 'FULLNAME'], ['2', 'X']] }]);
  assert.equal(fewer.ok, false);
});

test('A PART WITH NO ROWS IS REFUSED BY NAME (an empty sheet, or a header and nothing under it)', () => {
  const a = part('a.xlsx', ['1']);
  for (const rows of [[], [HEAD], undefined]) {
    const r = P.joinDeckRows_([a, { name: 'empty.xlsx', rows }]);
    assert.equal(r.ok, false); assert.match(r.error, /empty\.xlsx haina safu\. \/ empty\.xlsx has no rows\./);
  }
  assert.equal(P.joinDeckRows_([{ name: 'first-empty.xlsx', rows: [] }, a]).ok, false, 'the first part too');
});

test('A CUSTOMER IN TWO PARTS IS REFUSED: the day\'s arrears would be counted twice; the message counts them, shows three and says nothing was sent', () => {
  const a = part('a.xlsx', ['10', '11', '12', '13', '14']), b = part('b.xlsx', ['20', '12', '13', '14', '11']);
  const r = P.joinDeckRows_([a, b]);
  assert.equal(r.ok, false); assert.equal(r.twice, 4);
  assert.match(r.error, /^REF# 4 zipo kwenye faili zaidi ya moja \(mfano: 12, 13, 14\)\./, 'Swahili first, four REF#, the first three shown');
  assert.match(r.error, /4 REF# appear in more than one file \(for example 12, 13, 14\)\. Uploading would count their arrears twice, so nothing was sent/);
  // the same part chosen twice
  assert.equal(P.joinDeckRows_([a, a]).ok, false);
  // a customer in three parts is ONE customer
  const c = P.joinDeckRows_([part('a', ['1', '2']), part('b', ['1']), part('c', ['1', '3'])]);
  assert.equal(c.ok, false); assert.equal(c.twice, 1, 'counted once however many parts hold it');
  // the same REF# written another way is the same customer: case, blanks, a number
  const other = P.joinDeckRows_([{ name: 'a', rows: [HEAD, ['ab-1', 'X', 1, 'T']] }, { name: 'b', rows: [HEAD, ['  AB-1 ', 'X', 1, 'T']] }]);
  assert.equal(other.ok, false);
  const num = P.joinDeckRows_([{ name: 'a', rows: [HEAD, [123, 'X', 1, 'T']] }, { name: 'b', rows: [HEAD, ['123', 'X', 1, 'T']] }]);
  assert.equal(num.ok, false, 'a number and its text are one REF#');
});

test('A REPEAT INSIDE ONE FILE IS LEFT ALONE, AND SO IS A BLANK REF: only a customer in TWO files is a mistake of the choice', () => {
  const rep = P.joinDeckRows_([part('a.xlsx', ['1', '1', '2']), part('b.xlsx', ['3'])]);
  assert.equal(rep.ok, true, 'as the loan system wrote it');
  assert.equal(rep.rows.length, 1 + 4);
  const blanks = P.joinDeckRows_([{ name: 'a', rows: [HEAD, ['', 'X', 1, 'T'], [null, 'Y', 1, 'T']] }, { name: 'b', rows: [HEAD, ['', 'Z', 1, 'T'], ['  ', 'W', 1, 'T']] }]);
  assert.equal(blanks.ok, true, 'rows with no REF# are the server\'s to drop (it names them), not repeats of each other');
});

test('THE REF# COLUMN IS FOUND THE WAY THE SERVER FINDS IT, and with none the join goes ahead (the server will say there is nothing to key on)', () => {
  for (const h of ['REF#', 'Ref', 'REF NO', 'ref #', 'REF NO.', 'Ref Number', 'REFERENCE', 'Reference No', 'loan ref', 'LOAN REF#']) {
    const head = [h, 'FULLNAME'];
    const r = P.joinDeckRows_([{ name: 'a', rows: [head, ['7', 'X']] }, { name: 'b', rows: [head, ['7', 'Y']] }]);
    assert.equal(r.ok, false, h + ' is read as the REF column');
  }
  const none = P.joinDeckRows_([{ name: 'a', rows: [['FULLNAME'], ['X']] }, { name: 'b', rows: [['FULLNAME'], ['X']] }]);
  assert.equal(none.ok, true, 'no REF column: nothing to compare, the parts are joined as they are');
  // the server's list, held to the page's list
  const srv = readFileSync(new URL('../api/_lib/importers.js', import.meta.url), 'utf8').match(/export const REF_HEADERS = \[([\s\S]*?)\];/)[1];
  const serverList = [...srv.matchAll(/'([^']+)'/g)].map(m => m[1]);
  assert.deepEqual(P.REFS, serverList, 'the page looks for the REF in the same headers, in the same order, as the importer');
});

test('A REF# THAT IS AN OBJECT\'S OWN KEY NAME CANNOT BREAK THE COMPARISON (constructor, __proto__, toString)', () => {
  for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
    assert.equal(P.joinDeckRows_([part('a', [k, '1']), part('b', ['2'])]).ok, true, k + ' once is one customer');
    const dup = P.joinDeckRows_([part('a', [k]), part('b', [k])]);
    assert.equal(dup.ok, false, k + ' in two parts is two parts holding one customer'); assert.equal(dup.twice, 1);
  }
});

test('TWO TEN-THOUSAND-ROW PARTS ARE JOINED AT ONCE (twenty thousand rows, no wait for a person to see)', () => {
  const big = (n0) => ({ name: 'p' + n0, rows: [HEAD].concat(Array.from({ length: 10000 }, (_, i) => ['R' + (n0 + i), 'N', i, 'T'])) });
  const t0 = Date.now();
  const r = P.joinDeckRows_([big(0), big(10000)]);
  assert.equal(r.ok, true); assert.equal(r.rows.length, 20001); assert.deepEqual(r.counts, [10000, 10000]);
  assert.ok(Date.now() - t0 < 2000, 'a second is plenty: ' + (Date.now() - t0) + ' ms');
});

test('NOTHING IS ADDED TO THE REQUEST: one place calls /api/upload, the joined rows go through the one slicer, and the new block asks the network for nothing', () => {
  assert.equal((code(PAGE).match(/\/api\/upload/g) || []).length, 1, 'the page has one place that posts an upload: the slicer');
  const block = code(PAGE.slice(PAGE.indexOf('/* SEVERAL FILES FOR ONE DECK'), PAGE.indexOf('function setSnapFromFile_(d){')));
  assert.ok(block.length > 2500, 'the block was found');
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|\/api\//.test(block), 'joining and checking happen in the browser: no request');
  const click = code(grab(/\$\('go'\)\.addEventListener\('click', function\(\)\{[\s\S]*?\n\}\);\n/));
  assert.ok(click.includes('rowsP = Promise.resolve(deckMulti.rows);'), 'the joined rows are what the slicer is given');
  assert.equal((click.match(/sendInSlices_\(/g) || []).length, 1, 'and there is one call of the slicer, for every kind of file');
  assert.ok(click.includes("if (deckMulti && deckMulti.type !== $('type').value){"), 'files joined for one report are refused for another before anything is read or sent');
  assert.ok(click.indexOf("deckMulti.type !== $('type').value") < click.indexOf("$('go').disabled = true"), 'and the refusal comes first');
  assert.ok(click.includes("+ (joinedNote ? '\\n' + joinedNote : '')"), 'the Done message says how many files were joined');
});

test('THE CHOICE: several files go to the joiner for the two decks, a new choice drops what was being read for the old one, and the files are read one after another', () => {
  const change = code(grab(/\$\('file'\)\.addEventListener\('change', function\(e\)\{[\s\S]*?\n\}\);\n/));
  assert.ok(change.includes('deckMulti = null; deckPick_++;'), 'a new choice drops the joined rows and the pending read of the last one');
  assert.ok(/if \(all\.length > 1 && isDeckType_\(\$\('type'\)\.value\)\)\{[^}]*handleDeckFiles_\(all\);[^}]*return;/.test(change), 'two or more files for a deck type go to the joiner and stop there');
  assert.ok(change.indexOf("'defaulters-summary'") < change.indexOf('isDeckType_'), 'the summary keeps its own branch, ahead of this one');
  const handle = code(grab(/function handleDeckFiles_\([\s\S]*?\n\}\n/));
  assert.ok(!/Promise\.all/.test(handle), 'one file at a time: two big workbooks are never in memory together');
  assert.equal((handle.match(/readWorkbook\(/g) || []).length, 1, 'there is ONE call that opens a workbook, so no second way of reading them (a map over the files would open them all at once)');
  assert.ok(handle.indexOf('if (pick !== deckPick_) throw stale;') < handle.indexOf('readWorkbook('), 'and that call is made only after the check that the choice is still the current one, inside the chain, one file after the other');
  assert.ok(/chain = chain\.then\(function\(\)\{\s*if \(pick !== deckPick_\) throw stale;/.test(handle), 'a read for an older choice stops at its next file');
  assert.ok(/if \(files\.length > MAX_DECK_FILES_\) return deckRefused_\(/.test(handle), 'a sensible number of files');
  assert.ok(/if \(err === stale \|\| pick !== deckPick_\) return;/.test(handle), 'and says nothing about a choice that is no longer the current one');
  const refuse = code(grab(/function deckRefused_\([\s\S]*?\n\}\n/));
  assert.ok(refuse.includes("$('file').value = '';") && refuse.includes('deckMulti = null; chosenFile = null;'), 'a refusal empties the box, so that choosing the same files again is a new choice');
  assert.equal(P.MAX, 10);
});

test('THE NEW CODE IS PLAIN ASCII: the dash, the dot, the dots and the signs are written as unicode escapes, never as the characters', () => {
  const block = PAGE.slice(PAGE.indexOf('/* SEVERAL FILES FOR ONE DECK'), PAGE.indexOf('function setSnapFromFile_(d){'));
  const bad = [...block].filter(c => c.charCodeAt(0) > 126);
  assert.deepEqual(bad, [], 'a character outside plain text in the new block');
  assert.ok((block.match(/\\u[0-9a-f]{4}/g) || []).length >= 8, 'the signs are there, as escapes');
});
