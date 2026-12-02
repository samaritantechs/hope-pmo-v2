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
     - the new code is plain ASCII (the unicode escapes are written as escapes).

   AND, since handbook Part 192 ("Am not seeing multiple files upload yet... I told you I can't remember everything I asked and I hope you always leave
   nothing behind brother" -- the owner, 2 Dec 2026): inside the installed app the phone's file picker hands over ONE file at a time, so

     - a choice ADDS to the files already chosen (the two decks and the day summary); the same file, known by its name and size, is taken once;
     - Upload never sends a part for the whole: with two or more files chosen, only the joined deck or the summed segments may go, and a press while
       they are still being read, or after a refusal, sends nothing and says why;
     - the day summary's joiner says nothing for a choice that is no longer the current one, and refuses one segment in two files;
     - the list is built as text, and is declared before the page's first syncFields() (which runs while the page loads);
     - the helper's card and ready answer say the same thing the page now does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const PAGE = readFileSync(new URL('../public/upload.html', import.meta.url), 'utf8');
const grab = re => { const m = PAGE.match(re); assert.ok(m, 'upload.html no longer contains ' + re + ' -- the extractor needs updating'); return m[0]; };
const LIFTED = [
  grab(/function isDeckType_\(t\)\{[^\n]*\}\n/), grab(/var MAX_DECK_FILES_ = \d+;/), grab(/var REF_HEADERS_ = \[[^\]]*\];/),
  grab(/function deckKey_\(v\)\{[^\n]*\}\n/), grab(/function deckSheetOf_\([\s\S]*?\n\}\n/), grab(/function joinDeckRows_\([\s\S]*?\n\}\n/),
  grab(/function fileKey_\(f\)\{[^\n]*\}\n/), grab(/function addPicked_\([\s\S]*?\n\}\n/),
  'return { isDeckType_: isDeckType_, deckSheetOf_: deckSheetOf_, joinDeckRows_: joinDeckRows_, MAX: MAX_DECK_FILES_, REFS: REF_HEADERS_, fileKey_: fileKey_, addPicked_: addPicked_ };',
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
  const change = code(grab(/function takeFiles_\(all\)\{[\s\S]*?\n\}\n/));
  assert.ok(change.includes('deckMulti = null; deckPick_++;'), 'a new choice drops the joined rows and the pending read of the last one');
  assert.ok(/if \(all\.length > 1 && isDeckType_\(\$\('type'\)\.value\)\)\{[^}]*handleDeckFiles_\(all\);[^}]*return;/.test(change), 'two or more files for a deck type go to the joiner and stop there');
  assert.ok(change.indexOf("'defaulters-summary'") < change.indexOf('isDeckType_'), 'the summary keeps its own branch, ahead of this one');
  assert.ok(change.includes('chosenFile = all[0] || null;') && change.includes('readWorkbook(f).then(function(wb){'), 'and one file goes the way one file always went');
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

/* ------------------------------------------------------------------------------------------------ handbook Part 192: a choice ADDS */
const fileOf = (name, size, lastModified = 1) => ({ name, size, lastModified });

test('A CHOICE ADDS: the files just chosen join the files chosen so far, in order; the same file (its name and size) is taken once and counted; neither list is changed', () => {
  const a = fileOf('part1.xlsx', 1000), b = fileOf('part2.xlsx', 2000), c = fileOf('part3.xlsx', 3000);
  const have = [a], fresh = [b, c];
  const r = P.addPicked_(have, fresh);
  assert.deepEqual(r.all, [a, b, c], 'in the order they were chosen'); assert.equal(r.added, 2); assert.equal(r.repeated, 0);
  assert.deepEqual(have, [a]); assert.deepEqual(fresh, [b, c]);
  assert.ok(r.all !== have, 'a new list: the old one is not the one that grows');
  // the first choice of all
  assert.deepEqual(P.addPicked_([], [a]), { all: [a], added: 1, repeated: 0 });
  // the same file again: by name and size, WHATEVER date the picker hands over this time (a phone's picker does not always hand the same date twice)
  const again = P.addPicked_([a, b], [fileOf('part2.xlsx', 2000, 999999)]);
  assert.deepEqual(again.all, [a, b]); assert.equal(again.added, 0); assert.equal(again.repeated, 1);
  // the same file twice in ONE choice is one file
  const twice = P.addPicked_([], [a, fileOf('part1.xlsx', 1000)]);
  assert.equal(twice.all.length, 1); assert.equal(twice.repeated, 1);
  // the same name with another size is another file; the same size under another name is another file
  assert.equal(P.addPicked_([a], [fileOf('part1.xlsx', 1001)]).added, 1);
  assert.equal(P.addPicked_([a], [fileOf('other.xlsx', 1000)]).added, 1);
  // a name that is an object's own key cannot be taken for "already chosen"
  for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    const one = P.addPicked_([], [fileOf(k, 5)]);
    assert.equal(one.added, 1, k + ' is a file like any other'); assert.equal(P.addPicked_(one.all, [fileOf(k, 5)]).repeated, 1);
  }
  assert.equal(P.fileKey_(fileOf('a|b', 1)) === P.fileKey_(fileOf('a', 'b|1')), false, 'the key keeps the name and the size apart');
});

test('THE FILE BOX: for a report that takes several a choice ADDS and the input is emptied; for every other report a choice replaces, as it always did; a closed picker changes nothing', () => {
  const change = code(grab(/\$\('file'\)\.addEventListener\('change', function\(e\)\{[\s\S]*?\n\}\);\n/));
  assert.ok(change.includes("if (!multiType_()){ picked_ = []; pickedBad_ = ''; paintPicked_(); takeFiles_(fresh); return; }"), 'every other report: one file, the list emptied, the choice taken as it is');
  assert.ok(change.indexOf('if (!multiType_())') < change.indexOf('if (!fresh.length) return;'), 'and that comes first: a single-file report with nothing chosen empties its box as before');
  assert.ok(change.includes('if (!fresh.length) return;'), 'a picker closed with nothing chosen leaves what was chosen');
  assert.ok(change.includes('var p = addPicked_(picked_, fresh);') && change.includes('picked_ = p.all;'), 'the choice is added to the list');
  assert.ok(change.includes("e.target.value = '';"), 'the input is emptied, so the next choice is a new choice even of a file of the same name');
  assert.ok(change.includes('takeFiles_(picked_.slice());'), 'and ALL the files chosen so far are what the page works with');
  assert.ok(change.indexOf("e.target.value = '';") < change.indexOf('takeFiles_(picked_.slice());'), 'in that order');
  const multi = code(grab(/function multiType_\(\)\{[^\n]*\}\n/));
  assert.ok(multi.includes("t === 'defaulters-summary' || isDeckType_(t)"), 'the reports that take several: the day summary and the two decks, the same three the file box is told to take several for');
  // Remove, Clear all and a change of the report type
  const remove = code(grab(/function removePicked_\([\s\S]*?\n\}\n/));
  assert.ok(remove.includes('picked_.splice(i, 1);') && remove.includes("if (!picked_.length) return clearPicked_('');") && remove.includes('takeFiles_(picked_.slice());'), 'Remove takes that one out and the page works with the rest');
  const clear = code(grab(/function clearPicked_\([\s\S]*?\n\}\n/));
  assert.ok(clear.includes("picked_ = []; pickedBad_ = '';") && clear.includes('takeFiles_([]);') && clear.includes("$('file').value = '';"), 'Clear all: nothing chosen, nothing read, the input empty');
  const onType = code(grab(/function pickedOnType_\(\)\{[\s\S]*?\n\}\n/));
  assert.ok(/if \(picked_\.length > 1\)\{\s*return clearPicked_\('[^']*The report type changed: choose the files again for this report\.'\);/.test(onType), 'several files chosen for the other report start over, and the page says so');
  assert.ok(onType.includes('if (picked_.length === 1 && !multiType_()) picked_ = [];'), 'one file stays chosen, in the list only while the new type takes several');
  const sync = code(grab(/function syncFields\(\)\{[\s\S]*?\n\}\n/));
  assert.ok(sync.includes('pickedOnType_();'), 'asked whenever the report type changes');
});

test('UPLOAD NEVER SENDS A PART FOR THE WHOLE: with two or more files chosen only the joined deck or the summed segments may go; while they are being read, or refused, nothing is sent', () => {
  const click = code(grab(/\$\('go'\)\.addEventListener\('click', function\(\)\{[\s\S]*?\n\}\);\n/));
  const guard = "if (picked_.length > 1 && !deckMulti && !(wbMulti && wbMulti.length)){";
  assert.ok(click.includes(guard), 'the guard');
  const at = click.indexOf(guard);
  assert.ok(at > 0 && at < click.indexOf("$('go').disabled = true"), 'before the button is taken and anything is read or sent');
  assert.ok(at < click.indexOf('readWorkbook(chosenFile)') && at < click.indexOf('sendInSlices_('), 'before the single-file read and before the one slicer');
  assert.ok(at < click.indexOf('if (!chosenFile){'), 'and before the test of the first file: the first file is not what decides when several were chosen');
  const body = click.slice(at, click.indexOf('if (!chosenFile){'));
  assert.ok(/if \(pickedBad_\) deckNote_\('msg bad', '\\u26a0 ' \+ pickedBad_\);/.test(body), 'refused: the refusal is said again');
  assert.ok(/The files are still being read: wait a moment, then press Upload again\./.test(body) && /Faili bado zinasomwa/.test(body), 'still being read: said in both languages');
  assert.ok(/\n\s*return;\n\s*\}\s*$/.test(body), 'and in both cases the handler stops there');
  // every refusal is remembered for it, and the list is kept
  const refuse = code(grab(/function deckRefused_\([\s\S]*?\n\}\n/));
  assert.ok(refuse.includes('pickedBad_ = text;') && !/picked_ = \[\]/.test(refuse), 'a refusal is remembered and the list stays (a person takes the wrong file out)');
});

test('THE DAY SUMMARY: a read for an older choice says nothing, and one segment in two files is refused before anything is kept to send', () => {
  const sum = code(grab(/function handleSummaryFiles_\(files\)\{[\s\S]*?\n\}\n/));
  assert.ok(sum.includes('var pick = deckPick_;'), 'which choice the read is for');
  assert.equal((sum.match(/if \(pick !== deckPick_\) return;/g) || []).length, 2, 'asked when the read ends well and when it fails');
  assert.ok(sum.indexOf('if (pick !== deckPick_) return;') < sum.indexOf('wbMulti = list;'), 'before the files are kept to send');
  assert.ok(/var twice = segs\.filter\(function\(g, i\)\{ return g !== '\?' && segs\.indexOf\(g\) !== i; \}\);/.test(sum), 'a segment named by two files (a file that names no segment cannot be judged)');
  assert.ok(sum.indexOf('if (twice.length){') < sum.indexOf('wbMulti = list;'), 'refused before the list is kept');
  const refusal = sum.slice(sum.indexOf('if (twice.length){'), sum.indexOf('wbMulti = list;'));
  assert.ok(refusal.includes('chosenFile = null;') && refusal.includes('pickedBad_ = ') && /return deckNote_\('msg bad'/.test(refusal), 'nothing is left to send, and the reason is kept for the Upload button');
  assert.ok(/is in two files: the day\\u2019s total would be counted twice\. Take one out of the list\./.test(refusal) && /ipo kwenye faili mbili/.test(refusal), 'in both languages, with what to do');
});

test('THE LIST IS BUILT AS TEXT, ASKS THE NETWORK FOR NOTHING, AND IS DECLARED BEFORE THE PAGE\'S FIRST syncFields()', () => {
  const start = PAGE.indexOf('/* A CHOICE ADDS TO WHAT WAS CHOSEN'), end = PAGE.indexOf('function takeFiles_(all){');
  assert.ok(start > 0 && end > start, 'the block was found');
  const raw = PAGE.slice(start, end), block = code(raw);
  assert.ok(block.length > 2500, 'and it is the whole block');
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(block), 'a file\'s name is whatever its maker called it: it is never read as markup');
  assert.ok((block.match(/\.textContent = /g) || []).length >= 5, 'the list is built as text nodes');
  assert.ok(block.includes("more.onclick = function(){ $('file').click(); };"), 'Add another file opens the same file box (the real chooser is tried in tools/browser-checks/upload-multi-deck.mjs)');
  assert.ok(block.includes("clear.onclick = function(){ clearPicked_(''); };") && block.includes('x.onclick = function(){ removePicked_(i); };'), 'Clear all and each Remove are wired to what they say');
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|\/api\//.test(block), 'the list is the page\'s own: no request');
  assert.deepEqual([...raw].filter(ch => ch.charCodeAt(0) > 126), [], 'plain ASCII: the signs are written as escapes');
  // syncFields() runs once while the page loads, before the script below it has run: the two lists it asks must exist by then
  const firstSync = PAGE.search(/\n\$\('type'\)\.addEventListener\('change', syncFields\);/);
  assert.ok(firstSync > 0, 'the load-time wiring was found');
  assert.ok(PAGE.indexOf('\nvar picked_ = [];') > 0 && PAGE.indexOf('\nvar picked_ = [];') < firstSync, 'picked_ is declared before the first syncFields()');
  assert.ok(PAGE.indexOf("\nvar pickedBad_ = '';") > 0 && PAGE.indexOf("\nvar pickedBad_ = '';") < firstSync, 'and so is pickedBad_');
  assert.equal((PAGE.match(/\nvar picked_ = /g) || []).length, 1, 'declared once');
  // the list's own element is on the page, hidden until something is chosen
  assert.match(PAGE, /<div id="pickedList" class="picked hide"><\/div>/);
});

test('THE HELPER SAYS WHAT THE PAGE DOES (the standing order of 1 Dec): the card and the ready answer say one after another, and that the app hands over one file at a time', async () => {
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const { CARDS } = await import('../api/_lib/claudian-cards-data.js');
  const { FAQ } = await import('../api/_lib/claudian-faq.js');
  const card = CARDS.find(c => c.id === 'admin-upload-several-files');
  assert.ok(card, 'the card is there');
  assert.match(card.text, /together, or one after another \(press the file box again; the app gives one at a time\)/);
  assert.match(card.text, /ONE upload/); assert.match(card.text, /Press Upload once: each upload replaces the last\./);
  assert.ok(!/Never send the parts one by one/.test(card.text), 'the old sentence read as "do not add them one by one": gone');
  const faq = FAQ.find(e => e.id === 'upload-several-files');
  assert.ok(faq, 'the ready answer is there');
  assert.match(faq.en.a, /or one after another: press the file box again to add the next \(in the app the picker gives one file at a time\)/);
  assert.match(faq.en.a, /Press Upload once, after all are added\./);
  assert.match(faq.sw.a, /au moja baada ya jingine: bonyeza kisanduku cha faili tena kuongeza linalofuata \(kwenye app unachagua moja moja\)/);
  assert.match(faq.sw.a, /Bonyeza Upload mara moja, baada ya kuongeza zote\./);
  for (const t of [card.text, faq.en.a, faq.sw.a]) assert.ok(!/hold Ctrl|shikilia Ctrl|\(Ctrl or Shift\)/.test(t), 'a phone has no Ctrl key: the words no longer depend on one');
});
