// USER MANAGEMENT OPENS FOR A PERSON WHO HOLDS THAT TAB AND NOTHING ELSE, AND SETTINGS COUNTS THE TEAMS ITSELF (handbook Part 251).
//   "Please since settings is getting larger - lets create a tab called USER MANAGEMENT ..." -- the owner, 12 Dec 2026 (Part 212, ledger A078 task 1).
// Two gaps of that move, found on 20 Dec while building the GMO zone (Part 250):
//   1. The new screen also read the Teams list, only to count the teams for another screen. That list answers to Teams, Settings and Adjust, so a person who
//      holds User management and nothing else was refused it and the whole screen failed ("Imeshindikana / Could not load").
//   2. The count was stored by that screen and read by Settings' sales-target line, so an admin who opened Settings first read "1 teams".
// What is held here: the server's side of the premise (who is let read what), the two views' reads, and the line that multiplies by the count, RUN.
// tools/browser-checks/portal-usermgmt-alone.mjs does the same on the real page in a real browser, against the real server.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const NOW = Date.parse('2026-12-20T09:00:00Z');
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const admin = read('public/mod/admin.js');
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');

const UM_ONLY = { code: 'ZQUM51', name: 'A USER MANAGEMENT CLERK', role: 'UM CLERK', teams: null, tabs: ['usermgmt'] };
const SET_ONLY = { code: 'ZQST52', name: 'A SETTINGS CLERK', role: 'SET CLERK', teams: null, tabs: ['settings'] };
const book = () => fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: ['KONGOWE', 'KIBAHA', 'TEMEKE'].map((team, i) => ({ team, zone: 'DAR CENTER', gmo: null, opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, team_code: 'TC-' + i })),
  access_codes: [{ code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null }],
  roles: [{ role: 'ADMIN', tabs: [] }], call_users: [], audit_log: [],
});

/** The text of a view's read wave: from its opening line to the first `.then(`, comments taken out. */
function waveOf(name) {
  const i = admin.indexOf('VIEWS.' + name + ' = function(){');
  assert.ok(i > 0, 'VIEWS.' + name + ' is in the admin module');
  const rest = admin.slice(i);
  const j = rest.search(/\.then\(function\(r\)\{/);
  assert.ok(j > 0, 'the view\'s wave ends in a then');
  return stripComments(rest.slice(0, j));
}

test('THE PREMISE, through the real door: a person who holds User management alone reads the codes and the officer accounts and is refused the Teams list; a Settings holder reads all three', async () => {
  const db = book();
  for (const fn of ['accessCodes', 'officerAccounts']) {
    await assert.doesNotReject(() => portalApi(db, UM_ONLY, fn, {}, NOW), fn + ': answered to User management alone');
  }
  await assert.rejects(() => portalApi(db, UM_ONLY, 'teams', {}, NOW), e => e.status === 403,
    'the Teams list answers to Teams, Settings and Adjust: a screen that reads it for a person who holds User management alone fails whole');
  for (const fn of ['teams', 'accessCodes', 'officerAccounts']) {
    await assert.doesNotReject(() => portalApi(db, SET_ONLY, fn, {}, NOW), fn + ': answered to Settings');
  }
});

test('THE USER MANAGEMENT VIEW ASKS FOR ITS OWN TWO READS AND FOR NOTHING OF THE TEAMS, and it keeps no team count (the count is Settings\' business)', () => {
  const w = waveOf('usermgmt');
  assert.match(w, /srv\('accessCodes'\)/, 'it reads the codes');
  assert.match(w, /srv\('officerAccounts'\)/, 'it reads the officer accounts');
  assert.ok(!/srvTeams_/.test(w) && !/srv\('teams'\)/.test(w), 'and not the Teams list: ' + w.replace(/\s+/g, ' '));
  // and the count itself is not set from this view: the module's one assignment is Settings' (the next test holds where)
  const code = stripComments(admin);
  const at = code.search(/S\.teamCount\s*=[^=]/);
  assert.ok(at > 0 && at > code.indexOf('VIEWS.settings = function(){') && !(at > code.indexOf('VIEWS.usermgmt = function(){')),
    'S.teamCount is set inside the Settings view, never in the User management view that comes after it in the file');
});

test('SETTINGS COUNTS THE TEAMS WITH ITS OWN READ, once, and a list that cannot be read never takes it down', () => {
  const w = waveOf('settings');
  assert.match(w, /srvTeams_\(\)\.catch\(function\(\)\{ return null; \}\)/, 'the Settings wave reads the teams through the one list the page remembers, and a failure is a null, not a throw');
  assert.equal((w.match(/srvTeams_\(\)/g) || []).length, 1, 'and reads it ONCE (two asks started together are two requests: the page remembers an answer, not a question on its way)');
  const i = admin.indexOf('VIEWS.settings = function(){');
  const rest = stripComments(admin.slice(i, i + 6000));
  assert.match(rest, /tm=r\[3\];\s*if \(tm && tm\.rows\) S\.teamCount = tm\.rows\.length;/, 'the count is set from the answer only when there is one');
  const all = stripComments(admin).match(/S\.teamCount\s*=[^=]/g) || [];
  assert.equal(all.length, 1, 'ONE place sets the count in the whole module (' + all.length + ')');
});

test('THE LINE THAT MULTIPLIES BY THE COUNT, RUN: seven teams read seven and follow what is typed; no count reads one team', () => {
  const a = admin.indexOf('function wireSettingsPreview_(){');
  const b = admin.indexOf('/* SEPARATE FROM wireClean ON PURPOSE.');
  assert.ok(a > 0 && b > a, 'the function is where it is expected');
  const code = admin.slice(a, b);
  const run = (S, weekly) => {
    const box = { value: String(weekly), oninput: null };
    const out = { textContent: '' };
    const byId = { cfg_SALES_TARGET_WEEKLY: box, cfgPreview_salesTarget: out };
    const money = n => Number(n || 0).toLocaleString('en-US');
    const ctx = { S, money, wireLockPreview_() {}, document: { getElementById: id => byId[id] || null } };
    vm.createContext(ctx); vm.runInContext(code, ctx);
    ctx.wireSettingsPreview_();
    const first = out.textContent;
    box.value = '50000000'; box.oninput();
    return { first, typed: out.textContent };
  };
  const seven = run({ teamCount: 7 }, 100000000);
  assert.match(seven.first, /^Timu 7: TZS 100,000,000\/wiki kila moja \u2192 lengo la kampuni TZS 140,000,000\/siku\. \/ 7 teams: TZS 100,000,000\/week each \u2192 company target TZS 140,000,000\/day\.$/);
  assert.match(seven.typed, /^Timu 7: TZS 50,000,000\/wiki/, 'it follows what is typed');
  assert.match(seven.typed, /TZS 70,000,000\/siku/, '7 teams at 50,000,000 a week is 70,000,000 a day');
  const none = run({}, 100000000);
  assert.match(none.first, /^Timu 1:/, 'with no count the line counts one team (the floor) and still works');
});
