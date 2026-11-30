// THE THREE DOORS LOOK A FUNCTION NAME UP AS AN OWN PROPERTY (handbook Part 179, addendum 4; found by a second read of the circled 18, 30 Nov 2026).
//
// `fn` comes straight out of a request body and each door keeps its functions in a plain object, so `HANDLERS['constructor']` was `Object`: called with
// (db, ...) it hands back its first argument, the database client, holder of the service-role key. /api/call asks for no sign-in at all. The response was a
// 500 only because JSON could not serialise the client (a circular reference inside its auth object), which is a property of a library, not a rule of ours.
// An ADMIN code or a view-only code reached the same line at the portal, and an admin's at HOPE Loan.
//
// The doors now refuse every name that is not one of their own. This file sweeps EVERY name Object.prototype carries, through all three, with a database that
// throws if the door so much as looks at it.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi } = await import('../api/_lib/call-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { loanApi } = await import('../api/_lib/loan-core.js');

/* A database that must not be touched: any property read throws, so a door that went on to read, to start a set's read or to hand the client back would show. */
function tripwire() {
  const touched = [];
  /* `then` answers undefined so the proxy is not a thenable: awaiting a returned proxy reads `.then`, and a trap that threw there turned "the door handed the client back"
     into "the door threw", which is how the first form of the test below passed on the code it was written against. */
  const db = new Proxy({}, { get(_t, k) { if (k === 'then') return undefined; touched.push(String(k)); throw new Error('the door touched the database: ' + String(k)); } });
  return { db, touched };
}

const NAMES = Object.getOwnPropertyNames(Object.prototype);
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', tabs: ['settings'] };
const VIEW_ONLY = { code: 'V', name: 'A SUPERVISOR', role: 'AUDITOR', tabs: [], readOnly: true };
const OFFICER = { code: 'O', name: 'AN OFFICER', role: 'FIELD OFFICER', tabs: ['team'], teams: ['MABIBO'] };

test('THE SWEEP IS REAL: Object.prototype carries the names the doors used to answer to', () => {
  for (const n of ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__']) assert.ok(NAMES.includes(n), n + ' is on Object.prototype');
  assert.ok(NAMES.length >= 10, 'the sweep reads every name Object.prototype has: ' + NAMES.length);
});

test('THE CALL DOOR (no sign-in) REFUSES EVERY NAME THAT IS NOT ITS OWN, AND TOUCHES NOTHING', async () => {
  for (const fn of NAMES) {
    const { db, touched } = tripwire();
    let got = 'no error', status = null;
    try { got = await callApi(db, fn, []); } catch (e) { got = String(e && e.message); status = e && e.status; }
    assert.equal(status, 400, 'fn=' + fn + ' is refused with 400, got: ' + (typeof got === 'string' ? got : typeof got));
    assert.match(got, /Unknown call API/, 'fn=' + fn);
    assert.deepEqual(touched, [], 'fn=' + fn + ' did not touch the database');
  }
});

test('THE CALL DOOR NEVER HANDS THE DATABASE CLIENT BACK, WHATEVER IS ASKED FOR (the very case the second read reproduced)', async () => {
  const { db } = tripwire();
  let out = null;
  try { out = await callApi(db, 'constructor', []); } catch { out = 'refused'; }
  assert.notEqual(out, db, 'fn=constructor must not return the database client');
  assert.equal(out, 'refused');
});

test('THE PORTAL DOOR REFUSES EVERY INHERITED NAME FOR AN ADMIN, A VIEW-ONLY CODE AND AN OFFICER ALIKE (a 400, never a TypeError, never the client)', async () => {
  for (const user of [ADMIN, VIEW_ONLY, OFFICER]) {
    for (const fn of NAMES) {
      const { db, touched } = tripwire();
      let got = 'no error', status = null;
      try { got = await portalApi(db, user, fn, {}); } catch (e) { got = String(e && e.message); status = e && e.status; }
      assert.equal(status, 400, user.role + ' fn=' + fn + ' is refused with 400, got: ' + (typeof got === 'string' ? got : typeof got));
      assert.match(got, /Unknown portal function/, user.role + ' fn=' + fn);
      assert.deepEqual(touched, [], user.role + ' fn=' + fn + ' did not touch the database (no set read was started either)');
    }
  }
});

test('THE HOPE LOAN DOOR REFUSES EVERY INHERITED NAME TOO', async () => {
  for (const fn of NAMES) {
    const { db, touched } = tripwire();
    let got = 'no error', status = null;
    try { got = await loanApi(db, ADMIN, fn, {}); } catch (e) { got = String(e && e.message); status = e && e.status; }
    assert.equal(status, 400, 'fn=' + fn + ' is refused with 400, got: ' + (typeof got === 'string' ? got : typeof got));
    assert.match(got, /Unknown HOPE Loan function/, 'fn=' + fn);
    assert.deepEqual(touched, [], 'fn=' + fn + ' did not touch the database');
  }
});

test('NAMES THAT ARE NOT TEXT ARE REFUSED THE SAME WAY (a JSON body can carry anything in `fn`)', async () => {
  for (const fn of [null, undefined, 0, 1, true, {}, [], ['constructor'], { toString: 1 }]) {
    const { db } = tripwire();
    await assert.rejects(() => callApi(db, fn, []), e => e.status === 400, 'call: ' + JSON.stringify(fn));
    await assert.rejects(() => portalApi(db, ADMIN, fn, {}), e => e.status === 400, 'portal: ' + JSON.stringify(fn));
    await assert.rejects(() => loanApi(db, ADMIN, fn, {}), e => e.status === 400, 'loan: ' + JSON.stringify(fn));
  }
});

test('A REAL NAME STILL REACHES ITS FUNCTION AT EACH DOOR (the check refuses strangers, it does not refuse the house)', async () => {
  const { fakeDb } = await import('./fake-db.mjs');
  const brand = await callApi(fakeDb({ settings: [] }), 'api_brand', []);
  assert.ok(brand && typeof brand === 'object', 'api_brand answers through the call door');
  const { PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
  const { LOAN_FUNCTIONS } = await import('../api/_lib/loan-core.js');
  assert.ok(PORTAL_FUNCTIONS.includes('dashboard') && PORTAL_FUNCTIONS.length > 100, 'the portal door has its functions');
  assert.ok(LOAN_FUNCTIONS.includes('pipelineSummary') && LOAN_FUNCTIONS.length > 20, 'the loan door has its functions');
  // The portal and loan doors, with a name each knows: they get past the name check (the tripwire then stops them at the first read, which is the proof).
  const { db, touched } = tripwire();
  await assert.rejects(() => portalApi(db, ADMIN, 'dashboard', {}), e => e.status !== 400, 'a real portal name is not refused as unknown');
  await assert.rejects(() => loanApi(db, ADMIN, 'pipelineSummary', {}), e => e.status !== 400, 'a real loan name is not refused as unknown');
  assert.ok(touched.length > 0, 'a real name went on to read');
});

test('OWNENTRY AND NAMETEXT, ON THEIR OWN', async () => {
  const { ownEntry, nameText } = await import('../api/_lib/own-name.js');
  const f = () => 1;
  const table = { api_x: f, 'with space': f };
  assert.equal(ownEntry(table, 'api_x'), f, 'an own name resolves');
  assert.equal(ownEntry(table, 'with space'), f);
  for (const n of NAMES) assert.equal(ownEntry(table, n), undefined, 'inherited ' + n + ' does not resolve');
  for (const n of ['', ' api_x', 'API_X', 'api_x ', 'api_y']) assert.equal(ownEntry(table, n), undefined, JSON.stringify(n));
  for (const n of [null, undefined, 0, true, {}, [], ['api_x'], { toString: 1 }]) assert.equal(ownEntry(table, n), undefined, 'not text: ' + typeof n);
  // a table that defines names of its own that shadow Object.prototype's is still read by what it OWNS
  const odd = { hasOwnProperty: 7, constructor: f };
  assert.equal(ownEntry(odd, 'constructor'), f, 'an own constructor is its own');
  assert.equal(ownEntry(odd, 'hasOwnProperty'), 7);
  assert.equal(ownEntry(Object.create(null), 'constructor'), undefined, 'a table with no prototype has no inherited names');
  assert.equal(nameText('api_x'), 'api_x', 'text is said as it is');
  assert.equal(nameText({ toString: 1 }), 'object');
  assert.equal(nameText(null), 'object');
  assert.equal(nameText(5), 'number');
});

test('THE SOURCE KEEPS THE OWN-NAME TEST AT EACH DOOR, AND NO PLAIN LOOKUP BY THE REQUEST\'S NAME IS LEFT', () => {
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1');
  const call = strip(readFileSync(new URL('../api/_lib/call-core.js', import.meta.url), 'utf8'));
  const portal = strip(readFileSync(new URL('../api/_lib/portal-core.js', import.meta.url), 'utf8'));
  const loan = strip(readFileSync(new URL('../api/_lib/loan-core.js', import.meta.url), 'utf8'));
  for (const [name, src] of [['call', call], ['portal', portal], ['loan', loan]]) {
    assert.match(src, /import \{ ownEntry, nameText \} from '\.\/own-name\.js';/, name + ' imports the one definition');
    assert.equal((src.match(/\bownEntry\(/g) || []).length, 1, name + ': one lookup of the table by the request\'s name, the guarded one');
  }
  assert.match(call, /const h = ownEntry\(HANDLERS, fn\);/);
  assert.match(portal, /const h = ownEntry\(FN, fn\);/);
  assert.match(loan, /const h = ownEntry\(FN, fn\);/);
  // and nothing reads the table by the request's name any other way
  assert.equal((call.match(/\bHANDLERS\[/g) || []).length, 0, 'no plain HANDLERS[...] lookup');
  assert.equal((portal.match(/\bFN\[(fn|name|req|r\.fn|body\.fn)\]/g) || []).length, 0, 'no plain FN[fn] lookup in the portal door');
  assert.equal((loan.match(/\bFN\[(fn|name|req|r\.fn|body\.fn)\]/g) || []).length, 0, 'no plain FN[fn] lookup in the loan door');
  // the refusals say what KIND a non-text name was, never build their text from it
  assert.match(call, /'Unknown call API: ' \+ nameText\(fn\)/);
  assert.match(portal, /'Unknown portal function: ' \+ nameText\(fn\)/);
  assert.match(loan, /'Unknown HOPE Loan function: ' \+ nameText\(fn\)/);
});
