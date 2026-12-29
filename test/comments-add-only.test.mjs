/* COMMENTS ARE ADDED TO, NEVER TAKEN AWAY.

     "Don't allow removing comment bro! Someone can add content not deleting"   -- the owner, 29 Dec 2026

   The follow-up comment log was already only ever written by adding a row. These are the ways a comment could still have been lost, each held here (or in the file named):
     - a box that is saved over (the extra followup checklist, a promotion rating note): extra-page, call-extra, call-extra-page, writeoff and promotion tests;
     - Settings, Clean old reports (the comment log, and customers who have a comment): portal.test.mjs;
     - an upload: "Replace all" on a comments file, and a follow-up file with a blank last-comment cell -- here. Every name and number is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { addOnly } = await import('../api/_lib/add-only.js');
const { supabase } = await import('../api/_lib/supabase.js');
const { default: uploadHandler, stampPlan } = await import('../api/upload.js');

test('THE RULE: what is stored stays, and new words go after it', () => {
  assert.equal(addOnly('', { add: 'First' }, 'D NAME: '), 'D NAME: First', 'what is sent as new words carries who and when');
  assert.equal(addOnly('One', { add: 'Two' }, 'D: '), 'One\nD: Two');
  assert.equal(addOnly('One', { add: '' }, 'D: '), 'One', 'nothing typed, nothing added');
  assert.equal(addOnly('One', { add: 'Two' }, 'D: ', ' · '), 'One · D: Two', 'a box kept on one line passes its own separator');
  // a page from before the rule sends the whole box
  assert.equal(addOnly('', { sent: 'First' }, 'D: '), 'First');
  assert.equal(addOnly('First', { sent: '' }, 'D: '), 'First', 'an emptied box removes nothing');
  assert.equal(addOnly('First', { sent: undefined }, 'D: '), 'First');
  assert.equal(addOnly('First, second', { sent: 'second' }, 'D: '), 'First, second', 'words cut out of the box stay stored');
  assert.equal(addOnly('First', { sent: 'First and more' }, 'D: '), 'First and more', 'typed after what was there');
  assert.equal(addOnly('First', { sent: 'Changed' }, 'D: '), 'First\nD: Changed', 'changed words go after, the old ones stay');
  assert.equal(addOnly(null, {}, 'D: '), '');
});

test('A COMMENTS UPLOAD IS ALWAYS AN ADDING ONE: "Replace all" is not a way to take comments away', () => {
  assert.equal(stampPlan('followup_comments', { mode: 'replace', uploadDate: '2026-12-20' }).replace, false);
  assert.equal(stampPlan('complaints', { mode: 'replace', uploadDate: '2026-12-20' }).replace, true, 'the other registers are as they were');
});

/* ---------------------------------------------------------------- the real upload handler */
const ADMIN = [{ code: 'A', name: 'ADMIN', role: 'ADMIN', teams: null, tabs: [] }];
const HEADER = ['TIMESTAMP', 'REF#', 'TEAM', 'FULLNAME', 'COMMENT', 'FU STATUS', 'PROMISE DATE', 'PROMISE AMT', 'BY', 'NEW NUMBER', 'DOCKET#'];

async function upload(db, body) {
  const orig = { from: supabase.from, rpc: supabase.rpc };
  supabase.from = db.from; supabase.rpc = db.rpc;
  const res = { statusCode: 200, body: null, setHeader() {}, status(c) { res.statusCode = c; return res; }, json(o) { res.body = o; return res; }, end() { return res; } };
  try { await uploadHandler({ method: 'POST', body: { code: 'A', ...body } }, res); } finally { supabase.from = orig.from; supabase.rpc = orig.rpc; }
  assert.equal(res.body && res.body.ok, true, JSON.stringify(res.body));
  return res.body;
}
const tables = extra => fakeDb({ access_codes: ADMIN, roles: [], teams: [{ team: 'TEAM1' }], settings: [], snapshot_summaries: [], followup_status: [], followup_comments: [], ...extra });

test('A SECOND UPLOAD OF A COMMENTS FILE CHANGES NO COMMENT AND REMOVES NONE, whatever the Upload page asks', async () => {
  const db = tables({ followup_comments: [{ id: 'typed-in-the-app', ref: '9001', comment: 'Written by an officer', created_at: '2026-12-01T08:00:00Z', upload_batch: null }] });
  const file = team => [HEADER, ['12/1/2026 09:00:00', '9001', team, 'MADE UP', 'First note', '', '', '', 'BY', '', ''], ['12/2/2026 09:00:00', '9001', team, 'MADE UP', 'Second note', '', '', '', 'BY', '', '']];
  await upload(db, { type: 'comments', meta: { uploadDate: '2026-12-20', mode: 'replace' }, rows: file('TEAM1') });
  const after = db._dump('followup_comments');
  assert.equal(after.length, 3);
  const again = await upload(db, { type: 'comments', meta: { uploadDate: '2026-12-20', mode: 'replace' }, rows: file('') });
  assert.equal(db._dump('followup_comments').length, 3, 'nothing was taken away and nothing was stored twice');
  assert.deepEqual(db._dump('followup_comments'), after, 'and no comment already there was changed, though the second file carries no team');
  assert.match(again.behaviour.text, /Comments are only added/);
  assert.ok(!again.duplicates, 'the answer does not call them payments already in the book');
});

test('A FOLLOW-UP FILE WITH A BLANK LAST-COMMENT CELL LEAVES THE COMMENT THE CUSTOMER HAS', async () => {
  const db = tables({ followup_status: [
    { ref: '9001', team: 'TEAM1', full_name: 'A MADE UP', last_comment: 'Promised Friday', comment_by: 'AN OFFICER', comment_at: '2026-12-10T08:00:00Z' },
    { ref: '9002', team: 'TEAM1', full_name: 'B MADE UP', last_comment: 'Old', comment_by: 'AN OFFICER', comment_at: '2026-12-10T08:00:00Z' },
  ] });
  const rows = [['REF#', 'TEAM', 'FULLNAME', 'ARREARS', 'LAST COMMENT', 'COMMENT BY', 'COMMENT AT'],
    ['9001', 'TEAM1', 'A MADE UP', '5000', '', '', ''],
    ['9002', 'TEAM1', 'B MADE UP', '7000', 'Newer words', 'ANOTHER', '12/20/2026'],
    ['9003', 'TEAM1', 'C MADE UP', '100', '', '', '']];
  await upload(db, { type: 'followup', meta: {}, rows });
  const by = Object.fromEntries(db._dump('followup_status').map(r => [r.ref, r]));
  assert.equal(by['9001'].last_comment, 'Promised Friday', 'a blank cell takes nothing away');
  assert.equal(by['9001'].comment_by, 'AN OFFICER');
  assert.equal(by['9001'].arrears, 5000, 'the rest of the row is updated as ever');
  assert.equal(by['9002'].last_comment, 'Newer words', 'a cell that says something is written');
  assert.equal(by['9003'].arrears, 100, 'a new customer is added');
});
