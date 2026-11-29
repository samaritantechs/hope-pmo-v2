/* docs/LEDGER.md -- every amendment the owner has asked for, with its status (CHAT.md section 2, 29 Nov 2026).
 *
 *   "I never saw the feedback JPG. And that's makes me afraid if you ever leave matters behind for good, I cant be remembering all the
 *    amendments needed – one day I may be questioned and answer with confidence yet finding out something am answering was never
 *    implemented brother"                                                                                  -- the owner, 29 Nov 2026
 *
 * A ledger that nobody checks is a ledger that drifts, so it is held the way CHAT.md is (test/chat.test.mjs): a row with no valid status, a DONE
 * row that names no pull request, a pull request the handbook of the work (CHAT.md section 4) has never heard of, or a ledger a new chat is not
 * pointed at, turns `npm test` red. It reads three files and no database. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ledger = read('docs/LEDGER.md');
const chat = read('CHAT.md');
const STATUS = ['DONE', 'BUILT-WAITING', 'PARTLY', 'NOT STARTED', 'ASKED', 'SUPERSEDED', 'DROPPED'];
const rows = ledger.split('\n').filter(l => /^\| A\d{3} \|/.test(l)).map(l => {
  const c = l.replace(/^\|\s*|\s*\|\s*$/g, '').split(/\s+\|\s+/);
  return { line: l, id: c[0], date: c[1], order: c[2], status: c[3], where: c[4], cells: c.length };
});

test('the ledger is a table of rows with an id, a date, the order, a status and where, and nothing else in a row', () => {
  assert.ok(rows.length >= 40, 'the ledger holds the orders of 25 to 29 November and everything after: ' + rows.length);
  for (const r of rows) {
    assert.equal(r.cells, 5, r.id + ' has five cells (a "|" inside a cell breaks the table): ' + r.line.slice(0, 90));
    assert.match(r.date, /^\d{1,2} (Nov|Dec|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct) 20\d\d$/, r.id + ' has a date');
    assert.ok(r.order.length > 20, r.id + ' says what was ordered');
    assert.ok(r.where.length > 0, r.id + ' says where');
  }
  const ids = rows.map(r => r.id);
  assert.equal(new Set(ids).size, ids.length, 'every id is used once');
  // newest first: the ids run down from the newest order to the oldest, without a gap
  const nums = ids.map(i => Number(i.slice(1)));
  for (let i = 1; i < nums.length; i++) assert.equal(nums[i], nums[i - 1] - 1, 'the ids run down by one from ' + ids[i - 1] + ' to ' + ids[i] + ' (add a new order at the TOP with the next number)');
  assert.equal(nums[nums.length - 1], 1, 'and end at A001');
});

test('every status is one of the words the ledger defines, and a DONE row names its pull request or says it was delivered in the chat', () => {
  for (const r of rows) {
    const word = STATUS.find(w => r.status === w || r.status.startsWith(w + ' ') || r.status.startsWith(w + ':') || r.status.startsWith(w + ' ('));
    assert.ok(word, r.id + ' has a status the ledger defines (' + STATUS.join(', ') + '), not "' + r.status.slice(0, 40) + '"');
    if (word === 'DONE') assert.ok(/#\d{3,}/.test(r.where) || /the chat/i.test(r.where), r.id + ' is DONE and names the pull request that did it, or says it was delivered in the chat');
    if (word === 'SUPERSEDED') assert.ok(/\bA\d{3}\b/.test(r.status), r.id + ' says which order replaced it');
    if (word === 'NOT STARTED' || word === 'PARTLY' || word === 'ASKED' || word === 'BUILT-WAITING') assert.ok(r.status.length > word.length + 8, r.id + ' says what is waiting, never just the word');
  }
  // the words the table of definitions explains are the words the rows use
  for (const w of STATUS) assert.ok(ledger.includes('| ' + w + ' |'), 'the ledger defines ' + w);
});

test('every pull request the ledger names is one CHAT.md section 4 knows, so the two records cannot drift apart', () => {
  const sec4 = chat.slice(chat.indexOf('## 4. Where the work stands'), chat.indexOf('## 5.'));
  assert.ok(sec4.length > 1000, 'section 4 is found');
  const named = new Set();
  for (const r of rows) for (const m of r.where.matchAll(/#(\d{3,})/g)) named.add(m[1]);
  assert.ok(named.size >= 30, 'the ledger names the pull requests that built the orders: ' + named.size);
  const unknown = [...named].filter(n => !new RegExp('#' + n + '\\b').test(sec4));
  assert.deepEqual(unknown, [], 'CHAT.md section 4 has no entry for #' + unknown.join(', #') + ': add it (CLAUDE.md section 3)');
});

test('a new chat is pointed at the ledger, and the owner\'s order for it is on record in their words', () => {
  assert.ok(chat.includes('docs/LEDGER.md'), 'CHAT.md names the ledger');
  assert.match(chat, /First five minutes[\s\S]*?docs\/LEDGER\.md/i, 'the first five minutes of a new chat include reading it');
  assert.ok(chat.includes('I cant be remembering all the amendments needed'), 'the owner\'s words are in CHAT.md section 2');
  assert.match(ledger, /^# LEDGER\.md/m);
});
