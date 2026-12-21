/* docs/JOURNEY.md -- where the "revolution" stands (CHAT.md section 2, 20 Dec 2026).
 *
 *   "Bullet list of accomplishment after every task done in the revolution system amendments so that am always aware where the journey is"
 *                                                                                                  -- the owner, 20 Dec 2026
 *
 * The list is the owner's twenty-eight tasks of 12 December and the eleven matters of 19 December, each with its status. It is held the way the ledger is
 * (test/ledger.test.mjs): a row with no valid status, a DONE row that names no pull request, a pull request CHAT.md section 4 has never heard of, a task
 * that has gone missing from the list, or a CHAT.md that no longer points a new chat at it, turns `npm test` red. It reads files and no database. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const journey = read('docs/JOURNEY.md');
const chat = read('CHAT.md');
const STATUS = ['DONE', 'PARTLY', 'NOT STARTED', 'ASKED', 'SUPERSEDED'];
const cellsOf = l => l.replace(/^\|\s*|\s*\|\s*$/g, '').split(/\s+\|\s+/);
const part = (from, to) => journey.slice(journey.indexOf(from), to ? journey.indexOf(to) : undefined);
const tasks = part('## The twenty-eight tasks', '## The eleven matters').split('\n').filter(l => /^\| \d+b? \|/.test(l)).map(l => ({ line: l, c: cellsOf(l) }));
const matters = part('## The eleven matters').split('\n').filter(l => /^\| \([a-k]\) \|/.test(l)).map(l => ({ line: l, c: cellsOf(l) }));

test('the journey holds every task of the owner\'s standing order of 12 December (18 does not exist in their list) and the eleven matters of 19 December', () => {
  const nums = tasks.map(t => t.c[0]);
  const expected = [];
  for (let n = 1; n <= 29; n++) { if (n === 18) continue; expected.push(String(n)); if (n === 2) expected.push('2b'); }
  assert.deepEqual(nums, expected, 'every task is listed once, in order');
  assert.deepEqual(matters.map(m => m.c[0]), '(a) (b) (c) (d) (e) (f) (g) (h) (i) (j) (k)'.split(' '), 'the eleven matters, a to k');
  for (const r of tasks.concat(matters)) assert.equal(r.c.length, 4, 'four cells (a "|" inside a cell breaks the table): ' + r.line.slice(0, 80));
});

test('every status is a word the ledger defines; a DONE row names the pull request that did it; a row that is not done says what waits', () => {
  for (const r of tasks.concat(matters)) {
    const [id, task, status, where] = r.c;
    const word = STATUS.find(w => status === w || status.startsWith(w + ' ') || status.startsWith(w + ':') || status.startsWith(w + ' ('));
    assert.ok(word, id + ' has a status from ' + STATUS.join(', ') + ', not "' + status.slice(0, 30) + '"');
    assert.ok(task.length > 20, id + ' says what the task is');
    if (word === 'DONE') assert.ok(/#\d{3,}/.test(where) || /CHAT\.md section 2/.test(where), id + ' is DONE and names the pull request that did it (or the standing rule it is)');
    if (word === 'PARTLY' || word === 'NOT STARTED' || word === 'ASKED') assert.ok(status.length > word.length + 4 || /\(A\d{3}\)/.test(task) || /A\d{3}/.test(status), id + ' says what is waiting');
  }
});

test('every pull request the journey names is one CHAT.md section 4 knows, so the two records cannot drift apart', () => {
  const sec4 = chat.slice(chat.indexOf('## 4. Where the work stands'), chat.indexOf('## 5.'));
  assert.ok(sec4.length > 1000, 'section 4 is found');
  const named = new Set();
  for (const r of tasks.concat(matters)) for (const m of r.c[3].matchAll(/#(\d{3,})/g)) named.add(m[1]);
  assert.ok(named.size >= 25, 'the journey names the pull requests that did the work: ' + named.size);
  const unknown = [...named].filter(n => !new RegExp('#' + n + '\\b').test(sec4));
  assert.deepEqual(unknown, [], 'CHAT.md section 4 has no entry for #' + unknown.join(', #') + ': add it (CLAUDE.md section 3)');
});

test('a new chat is pointed at the journey, and the owner\'s order for it is on record in their words', () => {
  assert.ok(chat.includes('docs/JOURNEY.md'), 'CHAT.md names the journey');
  assert.ok(chat.includes('Bullet list of accomplishment after every task done in the revolution system amendments so that am always aware where the journey is'), 'the owner\'s words are in CHAT.md section 2');
  assert.match(journey, /^# JOURNEY\.md/m);
  assert.match(journey, /As of \d{1,2} December 2026, after #\d{3,}\./, 'the file says as of when');
});

test('the list the owner reads is in PLAIN WORDS (their order of 21 December): a section with the four headings, bullets of real sentences, and not one task number, matter letter, ledger id, Part or pull request in it', () => {
  const plain = journey.slice(journey.indexOf('## In plain words'), journey.indexOf('## The twenty-eight tasks'));
  assert.ok(journey.indexOf('## In plain words') > 0 && journey.indexOf('## In plain words') < journey.indexOf('## The twenty-eight tasks'), 'the plain list comes first, above the tables');
  for (const heading of ['**Done and live**', '**Begun, not finished**', '**Next, in this order**', '**Ordered, not started**']) assert.ok(plain.includes(heading), 'the plain list has "' + heading + '"');
  const bullets = plain.split('\n').filter(l => l.startsWith('- '));
  assert.ok(bullets.length >= 25, 'it is a real list: ' + bullets.length + ' bullets');
  for (const b of bullets) assert.ok(b.length > 40, 'a bullet says what a thing is, not a label: ' + b.slice(0, 60));
  // the filing system's numbers are the chats' and are not the owner's: none of them stands in the plain list in place of words
  const numbers = [/#\d{2,}/, /\bPart \d/i, /\bA\d{3}\b/, /\b[Tt]asks? \d/, /\b[Mm]atters? \(/, /\(\w\)/, /\bRUN-ME-\d/i, /\bBUILD\b/];
  for (const b of bullets) for (const re of numbers) assert.ok(!re.test(b), 'a number or a letter is standing in for words (' + re + '): ' + b.slice(0, 100));
  assert.ok(chat.includes('Please bullet point what really something is not referring numbers'), 'the owner\'s words are in CHAT.md section 2');
});
