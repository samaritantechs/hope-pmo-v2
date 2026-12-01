/* The kept browser check of the Upload page's Append / Replace modes (tools/browser-checks/upload-mode.mjs) lives outside `npm test` on purpose: it needs a browser, and npm test guards the
   deploy. That is also how it went stale without a word: it drove Disbursed (taken off the loan-stage picker on 12 Nov, Parts 55 and 56) and Abnormal, Complaints and Restructures (taken off
   the report picker on 14 Aug, #193), and for months five of its points read an EMPTY select and failed for no reason that said so, and twelve more passed on nothing (handbook Part 189).

   So the part of it that needs no browser is held HERE, where npm test runs it: the lists at the top of the check (what the two pickers offer, what was taken off on request, which reports
   carry their own dates, which accumulate, which are snapshots) must equal the page's own pickers and its own STAMPED table and the server's own list of refused stages. A picker that
   changes without the check being brought along is a red npm test the same day. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = fs.readFileSync(path.join(ROOT, 'public/upload.html'), 'utf8');
const CHECK = fs.readFileSync(path.join(ROOT, 'tools/browser-checks/upload-mode.mjs'), 'utf8');
const SERVER = fs.readFileSync(path.join(ROOT, 'api/upload.js'), 'utf8');

const strings = src => [...src.matchAll(/'([^'\n]*)'/g)].map(m => m[1]);
/** The text of `const NAME = [ ... ];` in the check. */
const arrayText = name => { const m = new RegExp('\\nconst ' + name + ' = \\[([\\s\\S]*?)\\n?\\];').exec(CHECK); assert.ok(m, name + ' is a list at the top of the check'); return m[1]; };
const listOf = name => strings(arrayText(name).replace(/\/\/[^\n]*/g, ''));
/** The values of the options of a picker of the page. */
function optionsOf(id) {
  const i = PAGE.indexOf('<select id="' + id + '"');
  assert.ok(i >= 0, 'the page has a picker #' + id);
  const j = PAGE.indexOf('</select>', i);
  return [...PAGE.slice(i, j).matchAll(/<option\s+value="([^"]*)"/g)].map(m => m[1]);
}
const sorted = a => [...a].sort();

test('THE CHECK KNOWS EXACTLY THE REPORTS THE PAGE OFFERS: a report added to or taken off the picker is a red npm test until the check is brought along', () => {
  const page = optionsOf('type'), known = listOf('TYPES_OFFERED');
  assert.deepEqual(sorted(known), sorted(page), 'the report picker of public/upload.html and TYPES_OFFERED in tools/browser-checks/upload-mode.mjs differ: bring the check along (and read the handbook for why it changed)');
  assert.equal(new Set(page).size, page.length, 'no report twice in the picker');
});

test('THE CHECK KNOWS EXACTLY THE LOAN STAGES THE PAGE OFFERS, in order, and the owner uploads six', () => {
  const page = optionsOf('stage'), known = listOf('STAGES_OFFERED');
  assert.deepEqual(known, page, 'the loan-stage picker and STAGES_OFFERED differ');
  assert.equal(page.length, 6);
});

test('WHAT WAS TAKEN OFF ON REQUEST STAYS OFF, and the check says which words took it off', () => {
  const goneTypes = listOf('TYPES_GONE'), goneStages = listOf('STAGES_GONE');
  assert.deepEqual(goneTypes, ['abnormal', 'complaints', 'restructures'], '#193, 14 Aug: "am never uploading abnormal payments but only received ... remove the rest"');
  assert.deepEqual(goneStages, ['pending_disb', 'disbursed'], 'Parts 55 and 56, 12 Nov: "I do not upload disbursment sheet, remove it in uploads"');
  const types = optionsOf('type'), stages = optionsOf('stage');
  for (const t of goneTypes) assert.ok(!types.includes(t), t + ' is not in the report picker');
  for (const s of goneStages) assert.ok(!stages.includes(s), s + ' is not in the loan-stage picker');
  // the check's list of the two stages is the SERVER's own: one definition, said twice (api/upload.js refuses them whatever a saved link says)
  const m = /export const LOAN_UPLOAD_STAGES_REMOVED = new Set\(\[([^\]]*)\]\)/.exec(SERVER);
  assert.ok(m, 'the server names the refused stages in one set');
  assert.deepEqual(sorted(strings(m[1])), sorted(goneStages), 'the server refuses exactly the stages the check says are gone');
  assert.ok(CHECK.includes('#193, 14 Aug') && CHECK.includes('Parts 55 and 56'), 'the check names what took each of them off');
});

test('EVERY REPORT THE PAGE CAN STAMP IS COVERED BY A POINT OF THE CHECK, and no snapshot is expected to offer the choice', () => {
  // the page's own table of the reports that carry an upload stamp (Append / Replace for a chosen date)
  const m = /var STAMPED = \{([\s\S]*?)\};/.exec(PAGE);
  assert.ok(m, 'the page has its STAMPED table');
  const stamped = [...m[1].matchAll(/'([a-z-]+)'\s*:\s*1/g)].map(x => x[1]);
  const picker = optionsOf('type');
  const offeredStamped = stamped.filter(t => picker.includes(t));
  const dated = [...arrayText('DATED').matchAll(/\[\s*'([^']+)'/g)].map(x => x[1]);
  const others = listOf('STAMPED_OTHERS');
  assert.deepEqual(sorted([...dated, ...others]), sorted(offeredStamped),
    'the reports the page stamps (and offers) are exactly the dated ones and the registers the check drives: a new stamped report needs a point');
  for (const t of listOf('SNAPSHOTS')) assert.ok(!stamped.includes(t), t + ' is a snapshot: the page must not stamp it');
  // the stamped types the picker no longer offers are the ones taken off on request, and nothing else
  assert.deepEqual(sorted(stamped.filter(t => !picker.includes(t))), sorted(listOf('TYPES_GONE')), 'a stamped type that is not in the picker is one of the three taken off');
});

test('EVERYTHING THE CHECK SELECTS IS IN THE PICKER: no point reads an empty select', () => {
  const types = optionsOf('type'), stages = optionsOf('stage');
  const dated = [...arrayText('DATED').matchAll(/\[\s*'([^']+)',\s*(?:'([^']+)'|null)/g)].map(x => ({ type: x[1], stage: x[2] }));
  assert.ok(dated.length >= 2);
  for (const d of dated) { assert.ok(types.includes(d.type), d.type + ' is a report of the picker'); if (d.stage) assert.ok(stages.includes(d.stage), d.stage + ' is a stage of the picker'); }
  for (const t of [...listOf('STAMPED_OTHERS'), ...listOf('SNAPSHOTS')]) assert.ok(types.includes(t), t + ' is a report of the picker');
  // the literal calls: pick('type') and pick('type', 'stage')
  const calls = [...CHECK.matchAll(/\bpick\(\s*'([^']+)'(?:\s*,\s*'([^']+)')?\s*\)/g)];
  assert.ok(calls.length >= 3, 'the check drives the picker by pick()');
  for (const c of calls) { assert.ok(types.includes(c[1]), c[1] + ' is a report of the picker'); if (c[2]) assert.ok(stages.includes(c[2]), c[2] + ' is a stage of the picker'); }
});

test('A VALUE THAT IS NOT IN THE PICKER IS A FAILED POINT THAT SAYS SO: pick() never reads an empty select in silence', () => {
  const pick = /const pick = async \(v, stage\) => \{[\s\S]*?\n\};/.exec(CHECK);
  assert.ok(pick, 'the check has pick()');
  const body = pick[0];
  assert.ok(/stageHeld = g\.value === st/.test(body), 'the stage is read back after it is set');
  assert.ok(/return s\.value === t && stageHeld/.test(body), 'and the type');
  assert.ok(/if \(!held\) check\([\s\S]{0,120}is in the picker/.test(body), 'a value that was not held is recorded as a failed point named "... is in the picker"');
  // and the real DOM is read and compared, not only the lists
  assert.equal((CHECK.match(/getElementById\('(type|stage)'\)\.options\]\.map\(o => o\.value\)/g) || []).length, 2, 'the check reads the real options of both pickers');
});

test('THE POINTS THAT READ THE REAL PICKERS ARE IN THE CHECK, with their conditions: a point that is always true would pass on any page', () => {
  // These are spelled out on purpose: if one is reworded, reword this too. A browser check cannot be tested by the page it is run on while the page is right (the first run of the
  // deliberate breaks missed exactly these two: a point replaced by `true`, and a loop over nothing).
  for (const frag of [
    "check('the report picker offers exactly the reports this check knows', !lacks.length && !extra.length,",
    "check('the loan-stage picker offers exactly the six stages the owner uploads, in order', JSON.stringify(offered.stages) === JSON.stringify(STAGES_OFFERED),",
    "for (const t of TYPES_GONE) check('\"' + t + '\" is NOT in the report picker",
    "offered.types.indexOf(t) < 0",
    "for (const st of STAGES_GONE) check('\"' + st + '\" is NOT in the loan-stage picker",
    "offered.stages.indexOf(st) < 0",
    "const lacks = TYPES_OFFERED.filter(t => offered.types.indexOf(t) < 0), extra = offered.types.filter(t => TYPES_OFFERED.indexOf(t) < 0);",
  ]) assert.ok(CHECK.includes(frag), 'the check lost a point that reads the real pickers: ' + frag);
});
