/* db/RUN-ME-125-funds-and-finance-who-has-what-read-only.sql -- the lines that make it safe to paste, and what ties it to the menu, pinned (docs/HANDOFF.md Part 259).

     "So here use sql to see who has what so that do directly channel the existing granted access into the new tabs that replace the many old existing ones"
        -- the owner, 12 Dec 2026, the tasking, item 11

   The file is pasted into the owner's SQL editor on the live book, so this test holds what must stay true of it: it is one read only transaction, it names no write,
   it fits in one paste (under 10,000 characters: CHAT.md section 7), it is flush-left, it ends with its END line, it prints no access code and no team code (the team
   codes are only counted), and it names the Funds and Finance services as the menu does: when a service is added to one of the two groups in public/app.html this test
   fails until the file lists it, so that the list can never be one service short of what a person is offered. What the answer IS is checked by
   tools/db-checks/funds-finance-who-has-what-read-only.mjs, run by hand on a PostgreSQL made from the whole of db/schema.sql, with deliberate breaks of the file; this
   test is the guard that a later edit keeps those properties. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = readFileSync(path.join(ROOT, 'db/RUN-ME-125-funds-and-finance-who-has-what-read-only.sql'), 'utf8');
const CHECK = readFileSync(path.join(ROOT, 'tools/db-checks/funds-finance-who-has-what-read-only.mjs'), 'utf8');
const APP = readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const AUTH = readFileSync(path.join(ROOT, 'api/_lib/auth.js'), 'utf8');
const LOST = readFileSync(path.join(ROOT, 'api/_lib/lost-phone.js'), 'utf8');
// The text the owner runs: every line that is not a comment (a comment may say "insert" or "code" in words).
const CODE = FILE.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');
const NAV = JSON.parse(JSON.stringify(vm.runInNewContext(/var NAV = \[[\s\S]*?\n\];/.exec(APP)[0] + '; NAV')));   // out of the page's own realm: plain arrays
const entry = id => NAV.find(n => n.id === id);
const english = id => entry(id).label.split(' / ').pop();
// the services of a group: the screens with a tick of their own, a group inside it opened out (since Part 322 the weekly bonus holds two ticks and a third screen, the earners' list, that has none)
const services = g => entry(g).panes.flatMap(p => (entry(p).panes ? services(p) : [p])).filter(id => !entry(id).tabs || entry(id).tabs.includes(id));
const topOf = id => { let n = entry(id); while (n.pane) n = entry(n.pane); return n.id; };
/** The file's own list of services: (order, group, id, label) out of its VALUES. */
const SERVICES = [...CODE.matchAll(/\((\d+), '([A-Za-z]+)', '([a-z]+)', '([^']+)'\)/g)].map(m => ({ ord: Number(m[1]), grp: m[2], id: m[3], label: m[4] }));

test('the file is one read only transaction that ends with commit', () => {
  assert.match(FILE, /^begin read only;/m);
  assert.match(FILE, /^commit;\s*$/m);
  assert.ok(FILE.indexOf('begin read only;') < FILE.indexOf('commit;'));
});

test('the file names no write: no insert, update, delete, alter, drop, create, grant, revoke, truncate, vacuum or copy', () => {
  assert.doesNotMatch(CODE, /\b(insert|update|delete|alter|drop|create|grant|revoke|truncate|vacuum|copy)\b/i);
});

test('the file fits in one paste (under 10,000 characters), is flush-left, is plain ASCII and ends with its END line', async () => {
  assert.ok(FILE.length < 10000, 'the paste limit: ' + FILE.length);
  assert.doesNotMatch(FILE, /^[ \t]/m, 'a line that starts with a blank: an editor that indents pasted lines can cut the text (CHAT.md section 2)');
  assert.doesNotMatch(FILE, /[^\x00-\x7F]/, 'plain ASCII');
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-125$/);
  const { typedPasteProblems } = await import(path.join(ROOT, 'tools/paste-checks/lint.mjs'));
  assert.deepEqual(typedPasteProblems(FILE), [], 'every bracket and quote closes on its own line and no comment holds one');
});

test('it prints no access code and no team code: only the name, the role and counts leave, and the three tables are the only ones read', () => {
  assert.doesNotMatch(CODE, /\bcode\b/i, 'the word code stands alone in no statement of the file (the sweep of test/sql-no-access-code.test.mjs reads the same way)');
  assert.deepEqual([...new Set([...CODE.matchAll(/\bpublic\.([a-z_]+)/gi)].map(m => m[1]))].sort(), ['access_codes', 'roles', 'teams']);
  assert.equal(CODE.split('team_code').length - 1, 1, 'a team code is named once: to be counted');
  assert.match(CODE, /tc as \(select count\(\*\) as n from public\.teams t where btrim\(coalesce\(to_jsonb\(t\) ->> 'team_code', ''\)\) <> ''\),/, 'the count, read by name out of the row so that a book without the column still answers');
  // what is read of the access codes table: the name, the role and the ticks, nothing else
  assert.match(CODE, /c as \(select btrim\(coalesce\(a\.name, ''\)\) as nm, btrim\(coalesce\(a\.role, ''\)\) as role_txt, upper\(btrim\(coalesce\(a\.role, ''\)\)\) as rk, coalesce\(a\.tabs, '\{\}'::text\[\]\) as own from public\.access_codes a\),/);
  assert.match(CODE, /select f\.part, f\.a, f\.b, f\.c, f\.d, f\.e, f\.f from fin f order by f\.o1, f\.o2, f\.k1 collate "C", f\.k2 collate "C", f\.a collate "C";/, 'the answer has seven columns and nothing else leaves');
});

test('THE SERVICES ARE THE MENU\'S: those of Funds and Finance in the order of their groups, then the power to finalize', () => {
  const funds = services('grp_funds'), finance = services('grp_finance');
  const N = funds.length + finance.length;   // twelve since the bundle requests became the last button of Finance (Part 271)
  assert.equal(N, 12, 'the menu holds twelve services in the two groups');
  assert.equal(SERVICES.length, N + 1, 'one row for each, and the power to finalize');
  assert.deepEqual(SERVICES.map(s => s.ord), SERVICES.map((s, i) => i + 1));
  assert.equal(SERVICES[N - 1].id, 'bundle', 'the bundle requests are the last button of Finance');
  assert.deepEqual(SERVICES.filter(s => s.grp === 'Funds').map(s => s.id), funds, 'Funds: the file lists exactly the panes of grp_funds, in its order');
  assert.deepEqual(SERVICES.filter(s => s.grp === 'Finance').map(s => s.id), finance, 'Finance: exactly the panes of grp_finance, in its order');
  assert.deepEqual(SERVICES.slice(0, funds.length).map(s => s.grp), funds.map(() => 'Funds'), 'Funds first');
  assert.deepEqual(SERVICES.slice(0, N).map(s => s.id), [...funds, ...finance], 'then Finance');
  const power = SERVICES[N];
  assert.deepEqual([power.grp, power.id], ['Power', 'advfinal'], 'the finance manager\'s power to finalize: not a button of either group');
  assert.ok(!funds.includes('advfinal') && !finance.includes('advfinal') && !entry('advfinal'), 'it is no pane and no entry of the menu');
  for (const s of SERVICES.slice(0, N)) {
    assert.equal(s.label, english(s.id), s.id + ': the file says what the menu says (the English half of its label)');
    assert.equal(topOf(s.id), s.grp === 'Funds' ? 'grp_funds' : 'grp_finance', s.id + ' is under its own group');
  }
});

test('IT READS WHO HOLDS WHAT AS THE SIGN-IN DOES: the admin, the four view-only roles, the lost phone, the field officers\' team codes and the role found whatever its capitals', async () => {
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const { ADMIN_TABS, USER_TABS, FIELD_OFFICER_ROLE } = await import('../api/_lib/auth.js');
  const ids = SERVICES.map(s => s.id);
  // an admin holds everything, the power included
  for (const id of ids) assert.ok(ADMIN_TABS.includes(id), id + ' is a tab an admin holds');
  // a view-only code holds the base list and three more: of the thirteen it holds exactly the three the file names
  const viewHolds = ids.filter(id => USER_TABS.includes(id));
  assert.deepEqual(viewHolds, ['impreq', 'impappr', 'imprep'].sort((a, b) => ids.indexOf(a) - ids.indexOf(b)));
  assert.ok(CODE.includes("s.id in ('impreq', 'impappr', 'imprep')"), 'the three, in the file, for the view-only roles');
  assert.equal(CODE.split("'impreq', 'impappr', 'imprep'").length - 1, 2, 'in the roles of the view-only kind, and in the words that say so in Part 1');
  // the four spellings of a view-only role
  const spell = /const READONLY_ROLES = new Set\(\[([^\]]+)\]\);/.exec(AUTH);
  assert.ok(spell, 'the sign-in\'s own list of view-only roles');
  const roles = spell[1].split(',').map(x => x.trim().replace(/^'|'$/g, ''));
  assert.deepEqual(roles, ['AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY']);
  assert.ok(CODE.includes("in ('AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY') then 'view'"), 'each spelling is in the file');
  // the lost phone, with its blanks folded as the sign-in folds them
  assert.match(LOST, /export const LOST_ROLE = 'SIMU IMEPOTEA';/);
  assert.match(LOST, /const KR = s => String\(s == null \? '' : s\)\.trim\(\)\.toUpperCase\(\)\.replace\(\/\\s\+\/g, ' '\);/, 'the sign-in folds a run of blanks into one');
  assert.ok(CODE.includes("regexp_replace(x.rk, '\\s+', ' ', 'g') = 'SIMU IMEPOTEA'"), 'and so does the file');
  // a team code is the field officers'
  assert.equal(FIELD_OFFICER_ROLE, 'FIELD OFFICER');
  assert.ok(CODE.includes("rr.rk = 'FIELD OFFICER'") && CODE.includes("union select 'FIELD OFFICER'"), 'the file names that role, and shows it even when nothing else does');
  // the admin, as the sign-in reads it: trimmed and in capitals, nothing else
  assert.match(AUTH, /String\(user\.role \|\| ''\)\.trim\(\)\.toUpperCase\(\) === 'ADMIN'/);
  assert.ok(CODE.includes("when x.rk = 'ADMIN' then 'admin'"));
  // a role row is matched trimmed and in capitals, and a tab is compared as typed
  assert.match(AUTH, /const KROLE = s => String\(s == null \? '' : s\)\.trim\(\)\.toUpperCase\(\);/);
  assert.ok(CODE.includes('else s.id = any(k.tabs) end') && CODE.includes('s.id = any(c.own)'), 'a tab is compared as typed: a capitalised tab is not the tab');
});

test('the header says what SQL cannot see, so that nobody reads a tick as a button: the approval desk and the power of a holder of Settings', () => {
  assert.match(FILE, /^-- What SQL cannot see: the Advance approval desk is drawn only for the people the approver routing makes approvers, so fewer may see it than hold it\.$/m);
  assert.match(FILE, /^-- A holder of Settings can also finalize an advance month\.$/m);
  assert.match(FILE, /It prints NO access code and no team code, only counts\./);
  assert.match(FILE, /Nothing has to be moved\. Funds and Finance are menu entries and never a grant/);
});

test('the checking script names this file, proves it on a scratch PostgreSQL made from the whole schema and the team codes migration, and breaks it at least twenty ways', () => {
  assert.match(CHECK, /RUN-ME-125-funds-and-finance-who-has-what-read-only\.sql/);
  assert.match(CHECK, /db\/schema\.sql/);
  assert.match(CHECK, /db\/migrations\/2026-07-26-team-codes\.sql/);
  assert.match(CHECK, /begin read only/);
  assert.match(CHECK, /resolveTabs/);
  assert.match(CHECK, /isLostRole/);
  const breaks = CHECK.slice(CHECK.indexOf('const BREAKS = ['), CHECK.indexOf('let mutated = 0;'));
  assert.ok((breaks.match(/^  \['/gm) || []).length >= 20, 'deliberate breaks: ' + (breaks.match(/^  \['/gm) || []).length);
  assert.match(breaks, /an access code is printed in place of a name/);
  assert.match(breaks, /a write is added to the file/);
});
