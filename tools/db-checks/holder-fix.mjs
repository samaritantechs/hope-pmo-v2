/* THE LEADERS' HISTORY BROUGHT IN LINE WITH A LIST BY MONTH -- tools/holder-fix/build_blocks.py (docs/HANDOFF.md Part 328).

     "crosscheck with these right lists - so that we may update the manager and gmo monthly appearance names"   -- the owner, 26 Dec 2026

   The builder writes six blocks the owner pastes: LIST, PLAN, COUNT, APPLY, UNDO, CLEAN-UP. This check runs them on a real PostgreSQL made
   from the whole of db/schema.sql and the real migration of the leaders' history (db/RUN-ME-050), on a made-up company in which every
   rule of the builder has a team of its own (tools/holder-fix/made-up.mjs). It passes only when:
     1. EVERY BLOCK CAN BE PASTED: under 10,000 characters, flush-left, every bracket and quote closed on its own line, an END line.
     2. LIST, PLAN AND COUNT CHANGE NOTHING in the history, and COUNT says what the made-up company was built to make it say: the totals
        counted by hand, each name and how it is written, what is held back, the running month's differences, every kind of change.
     3. AFTER APPLY THE SYSTEM'S OWN READER (holderIndex in api/_lib/holders.js: the function the Annual report and Best of ask) names the
        list's person at every month end the list names; a held month, a year outside the list's, the running month and every other role
        read as before, row for row where the role is another's; no month is half changed; no two rows newly share a day.
     4. APPLY AGAIN CHANGES NOTHING and says so, and a fresh PLAN then finds nothing to change.
     5. UNDO PUTS THE HISTORY BACK BYTE FOR BYTE (the stamp of every row too); a second UNDO changes nothing; the fix applies again.
     6. CLEAN-UP removes the helper schema and leaves the history as applied.
     7. THE GUARDS HOLD, the history byte for byte unchanged in each: APPLY with no list, with no plan, on a list with a line gone or a
        name altered, with the old record never loaded (each of those before the plan, where PLAN refuses, and again after a good
        plan, where APPLY must refuse by itself), on a plan made for another list, after the history moved since the plan; UNDO after
        the history moved since the apply; a plan whose rows would cover the same days as a row it does not replace.
     8. A BLOCK CUT AT ANY STATEMENT either does its whole work or leaves the history alone, also when the owner carries on.
     9. THE HELPER TABLES ARE PRIVATE: the API's roles cannot read them, on a book that hands every new table and schema to those roles.
    10. THE LIST'S FINGERPRINT DOES NOT DEPEND ON THE BOOK'S SORT ORDER (a second book made with an ICU locale).

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/holder-fix.mjs
       RUNS=<runs.json> SEED=<seed.sql> BLOCKS=<a folder outside the repository> ... node tools/db-checks/holder-fix.mjs
                 (a real list on a book of your own making: SEED fills teams, team_holders and the ANNUAL_HOLDERS_LOADED setting; points
                  1, 3 to 6 and 8 are held, COUNT's answer is written to BLOCKS/count.txt, and the blocks to paste are left in BLOCKS)

   It makes, uses and drops its own scratch databases. NEVER point it at the live book. Every name in it is made up. */
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mod = p => import(pathToFileURL(ROOT + p).href);
const { teamKey, holderIndex, looseSame, cleanName, wordsOf, OPEN } = await mod('/api/_lib/holders.js');
const { typedPasteProblems } = await mod('/tools/paste-checks/lint.mjs');
const MADE = await mod('/tools/holder-fix/made-up.mjs');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const BASE = 'hope_holder_fix_check';
const REAL = !!process.env.RUNS;                                   // a real list on a book of the caller's own making
const YEAR = MADE.YEAR, LAST = MADE.LAST, end = MADE.end;
const psqlArgs = (db, one) => ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', ...(one ? ['-1'] : []), '-d', db, '-f', '-'];
const psql = (sql, db) => execFileSync('psql', psqlArgs(db, false), { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['pipe', 'pipe', 'pipe'] });
/* the SQL editor: the whole text as ONE transaction; what it shows is the last statement's answer */
const paste = (sql, db) => {
  try { return { out: execFileSync('psql', psqlArgs(db, true), { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['pipe', 'pipe', 'pipe'] }).trim() }; }
  catch (e) { return { out: '', err: String(e.stderr || e.message).trim() }; }
};
const lastLine = r => r.err ? 'ERROR: ' + r.err.split('\n').filter(l => /ERROR/.test(l))[0] : (r.out.split('\n').filter(Boolean).pop() || '');
let failed = 0;
const check = (ok, what, more) => { if (!ok) { failed++; console.log('FAIL  ' + what + (more ? '\n      ' + String(more).split('\n').slice(0, 12).join('\n      ') : '')); } else console.log('ok    ' + what); };

/* ---------- the blocks: built by the builder, in a folder outside the repository ---------- */
const OUT = process.env.BLOCKS ? path.resolve(process.env.BLOCKS) : fs.mkdtempSync(path.join(os.tmpdir(), 'holder-fix-'));
if ((OUT + path.sep).startsWith(ROOT + path.sep)) throw new Error('BLOCKS must be a folder outside the repository: the blocks carry leaders\' names');
fs.mkdirSync(OUT, { recursive: true });
const RUNS_FILE = REAL ? path.resolve(process.env.RUNS) : path.join(OUT, 'made-up-runs.json');
if (!REAL) fs.writeFileSync(RUNS_FILE, JSON.stringify(MADE.RUNS));
const RUNS = JSON.parse(fs.readFileSync(RUNS_FILE, 'utf8'));
const SEED = REAL ? fs.readFileSync(path.resolve(process.env.SEED || ''), 'utf8') : MADE.seedSql();
console.log(execFileSync('python3', ['-I', ROOT + '/tools/holder-fix/build_blocks.py', RUNS_FILE, OUT], { encoding: 'utf8' }).trim().split('\n').map(l => '      ' + l).join('\n'));
const NAMES = ['1-list', '2-plan', '3-count', '4-apply', '5-undo', '6-clean-up'];
const B = Object.fromEntries(NAMES.map(n => [n, fs.readFileSync(path.join(OUT, 'holders-' + n + '.sql'), 'utf8')]));
for (const n of NAMES) {
  const lines = B[n].trimEnd().split('\n'), bad = typedPasteProblems(B[n]);
  check(!bad.length && B[n].length < 10000 && /^-- END OF HOLDERS-/.test(lines[lines.length - 1]), n + ': a block the owner can paste (' + B[n].length + ' characters, ' + lines.length + ' lines, its END line)', bad.join('\n'));
}

/* ---------- the book ---------- */
const mk = (name, from, extra = '') => { psql(`drop database if exists ${name};`, 'postgres'); psql(`create database ${name}${from ? ' template ' + from : ''}${extra};`, 'postgres'); };
// the live book's API roles, and its habit of handing every new table (and here every new schema too) to them, so that the blocks' own `revoke` is really asked
psql(`do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end $$;`, 'postgres');
const SCHEMA = rd('db/schema.sql'), HOLDERS = rd('db/RUN-ME-050-team-holders.sql');
const fill = db => {
  psql('alter default privileges in schema public grant all on tables to anon, authenticated, service_role;', db);
  psql('alter default privileges grant usage on schemas to anon, authenticated;', db);
  psql('alter default privileges grant all on tables to anon, authenticated;', db);
  psql(SCHEMA, db); psql(HOLDERS, db); psql(SEED, db);
};
mk(BASE); fill(BASE);
const fresh = suffix => { const db = BASE + '_' + suffix; mk(db, BASE); return db; };
const FULL = "select coalesce(md5(string_agg(t::text, '|' order by team, role, from_date)), 'empty') from team_holders t;";
const BARE = "select coalesce(md5(string_agg(t::text, '|' order by team, role, from_date)), 'empty') from (select team, role, name, from_date, to_date, source from team_holders) t;";
const sum = (db, bare) => psql(bare ? BARE : FULL, db).trim();
const rowsOf = db => JSON.parse(psql("select coalesce(json_agg(t order by team, role, from_date), '[]') from (select team, role, name, from_date::text as from_date, to_date::text as to_date, source, stamped_at::text as stamped_at from team_holders) t;", db));

/* ---------- the reader: what the Annual report and Best of would be told, before and after ---------- */
const near = (a, b) => { const x = wordsOf(a); if (x.length !== 1 || x[0].length < 4) return false; const del = (w, i) => w.slice(0, i) + w.slice(i + 1);
  return wordsOf(b).some(w => (w.length === x[0].length + 1 && [...w].some((_, i) => del(w, i) === x[0])) || (x[0].length === w.length + 1 && [...x[0]].some((_, i) => del(x[0], i) === w))); };
const same = (a, b) => looseSame(a, b) || near(a, b) || near(b, a);
function reader(before, after) {
  const roles = [...new Set(RUNS.map(r => r[0]))], fails = [], fail = s => { if (fails.length < 30) fails.push(s); };
  const Bx = holderIndex(before), Ax = holderIndex(after), n = { named: 0, kept: 0, changed: 0, full: 0, held: 0, offList: 0 };
  const listAt = new Map(), tks = new Map();
  for (const [role, team, name, m1, m2, hold] of RUNS) for (let m = m1; m <= Math.min(m2, LAST); m++) listAt.set(role + '|' + teamKey(team) + '|' + m, { name, hold });
  for (const r of [...before, ...after]) if (roles.includes(r.role)) tks.set(r.role + '|' + teamKey(r.team), r.team);
  for (const r of RUNS) tks.set(r[0] + '|' + teamKey(r[1]), r[1]);
  for (const [rk, team] of tks) {
    const [role, tk] = rk.split('|');
    for (let m = 1; m <= LAST; m++) {
      const b = Bx.holderAt(team, role, end(m)), a = Ax.holderAt(team, role, end(m)), l = listAt.get(role + '|' + tk + '|' + m);
      if (l) {
        n.named++;
        if (l.hold) { n.held++; if (a !== b) fail('a HELD month moved: ' + team + ' month ' + m); continue; }
        if (l.name === '') { if (a !== '') fail('the list says nobody, the history says ' + JSON.stringify(a) + ': ' + team + ' month ' + m); }
        else if (a === undefined || a === '' || !same(l.name, a)) fail('the list says ' + l.name + ', the history says ' + JSON.stringify(a) + ': ' + team + ' month ' + m);
        if (b === a) n.kept++; else if (b !== undefined && b !== '' && a && same(b, a)) n.full++; else n.changed++;
      } else if (b !== a) { if (b !== undefined && b !== '' && a && same(b, a)) n.offList++; else fail('a month the list does not name moved: ' + team + ' month ' + m + ', ' + JSON.stringify(b) + ' to ' + JSON.stringify(a)); }
    }
    // the years outside the list's, and the running month and after: as before, on a spread of days
    for (const d of [(YEAR - 1) + '-01-01', (YEAR - 1) + '-03-15', (YEAR - 1) + '-06-30', (YEAR - 1) + '-07-01', (YEAR - 1) + '-12-31', YEAR + '-12-01', YEAR + '-12-15', YEAR + '-12-31', (YEAR + 1) + '-01-31', (YEAR + 1) + '-06-30'])
      if (Bx.holderAt(team, role, d) !== Ax.holderAt(team, role, d)) fail('a day outside the months of the list moved: ' + team + ' ' + d);
    // a month that changed is changed whole: its first and its fifteenth day read as its last
    for (let m = 1; m <= LAST; m++) {
      const l = listAt.get(role + '|' + tk + '|' + m); if (!l || l.hold) continue;
      const mm = YEAR + '-' + String(m).padStart(2, '0'), e = Ax.holderAt(team, role, end(m));
      if (Bx.holderAt(team, role, end(m)) !== e && (Ax.holderAt(team, role, mm + '-01') !== e || Ax.holderAt(team, role, mm + '-15') !== e)) fail('a changed month is not whole: ' + team + ' month ' + m);
    }
  }
  const key = r => [r.team, r.role, r.name, r.from_date, r.to_date, r.source, r.stamped_at].join('~');
  const others = rows => rows.filter(r => !roles.includes(r.role)).map(key).sort().join('\n');
  if (others(before) !== others(after)) fail('a row of ANOTHER ROLE was touched');
  for (const role of roles) {
    const open = rows => rows.filter(r => r.role === role && r.to_date === OPEN).map(r => teamKey(r.team) + '~' + cleanName(r.name)).sort().join('\n');
    if (open(before) !== open(after)) fail('the stretches still running for ' + role + ' are not the same teams and names');
  }
  const overlaps = rows => { let c = 0; const by = new Map(); for (const r of rows) { if (!roles.includes(r.role)) continue; const k = r.role + '|' + teamKey(r.team); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
    for (const v of by.values()) for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (v[i].from_date <= v[j].to_date && v[j].from_date <= v[i].to_date) c++; return c; };
  if (overlaps(after) > overlaps(before)) fail('rows that share a day: ' + overlaps(before) + ' before, ' + overlaps(after) + ' after');
  return { fails, n };
}

/* ---------- 2 to 6: the whole road ---------- */
{
  const db = fresh('a'), m0 = sum(db), before = rowsOf(db);
  const a1 = lastLine(paste(B['1-list'], db));
  check(a1 === 'THE LIST IS WHOLE: ' + RUNS.length + ' lines. Now run the PLAN block', 'LIST: ' + a1);
  const a2 = lastLine(paste(B['2-plan'], db));
  check(/^THE PLAN IS MADE and nothing is changed yet/.test(a2), 'PLAN: ' + a2);
  const c = paste(B['3-count'], db), lines = c.out.split('\n').filter(Boolean);
  if (process.env.BLOCKS) fs.writeFileSync(path.join(OUT, 'count.txt'), c.out + '\n');
  check(!c.err && sum(db) === m0, 'LIST, PLAN and COUNT changed nothing in the history (' + lines.length + ' lines of count)', c.err);
  check(lines.some(l => /^3 \| NEXT \| NOTHING IS CHANGED YET\. If the lines below are right, run the APPLY block \|/.test(l)), 'COUNT: the verdict is its third line: nothing is changed yet');
  check(/^1 \| THE LIST \| whole \|/.test(lines[0] || '') && /^2 \| OLD HISTORY \| loaded \|/.test(lines[1] || ''), 'COUNT: the list is whole and the old record is loaded');
  const total = (lines.find(l => /^5 \| TOTAL \|/.test(l)) || '');
  check(lines.filter(l => /^5 \| TOTAL \|/.test(l)).length === new Set(RUNS.map(r => r[0])).size, 'COUNT: a TOTAL line for each role of the list, and none for a role the list does not name');
  if (REAL) console.log('      ' + total + '\n      ' + (lines.find(l => /^3 \| NEXT \|/.test(l)) || ''));
  else {
    check(total.endsWith('| ' + MADE.EXPECT.total), 'COUNT: the totals counted by hand: ' + MADE.EXPECT.total, total);
    for (const [what, re] of MADE.EXPECT.count) check(lines.some(l => re.test(l)), 'COUNT: ' + what + ' ' + String(re).slice(1, 80).replace(/\\/g, ''), lines.filter(l => l.includes('| ' + what + ' |')).join('\n'));
    check(lines.filter(l => /\| DECEMBER \|/.test(l)).length === 1 && lines.filter(l => /\| HELD BACK \|/.test(l)).length === 1 && !lines.some(l => /\| CLASH \|/.test(l)), 'COUNT: one difference in the running month, one line held back, no clash');
  }
  const a4 = lastLine(paste(B['4-apply'], db));
  check(REAL ? /^APPLIED \|/.test(a4) : MADE.EXPECT.applied.test(a4), 'APPLY: ' + a4);
  const after = rowsOf(db), r = reader(before, after), mA = sum(db), mAb = sum(db, true);
  check(!r.fails.length, 'the system\'s own reader names the list\'s person at every month end the list names, and nothing else moved (' + JSON.stringify(r.n) + ')', r.fails.join('\n'));
  if (!REAL) {
    const E = MADE.EXPECT, ix = holderIndex(after);
    check(r.n.named === E.named && r.n.kept === E.keep && r.n.changed === E.change && r.n.full === E.full && r.n.held === E.held && r.n.offList === E.offList, 'the reader counts what was counted by hand: ' + [E.keep, E.change, E.full, E.held, E.offList].join(', '), JSON.stringify(r.n));
    const wrong = E.after.filter(([team, day, name]) => ix.holderAt(team, 'gmo', day) !== name).map(([team, day, name]) => team + ' ' + day + ': ' + JSON.stringify(ix.holderAt(team, 'gmo', day)) + ', not ' + JSON.stringify(name));
    check(!wrong.length, 'each rule\'s own team reads as its rule says (' + E.after.length + ' readings)', wrong.join('\n'));
    const spelt = t => after.filter(x => x.source === 'list' && teamKey(x.team) === teamKey(t)).map(x => x.team);
    check(spelt('ZETA ONE').every(t => t === 'ZETA-ONE') && spelt('ETA NGOMBE').every(t => t === "ETA NG'OMBE") && spelt('LAMBDA').every(t => t === 'LAMBDA') && spelt('ZETA ONE').length > 0 && spelt('LAMBDA').length > 0,
      'a new row carries the team as Teams & Staff spells it, and as the list does where the sheet has no such team');
  }
  const a4b = lastLine(paste(B['4-apply'], db));
  check(/^NOTHING WAS CHANGED \|/.test(a4b) && sum(db) === mA, 'APPLY again: nothing was changed, and it says so');
  paste(B['2-plan'], db);
  const again = paste(B['3-count'], db).out.split('\n').find(l => /^3 \| NEXT \|/.test(l)) || '';
  check(/NOTHING TO CHANGE: the history already reads as the list/.test(again) && sum(db) === mA, 'a fresh PLAN after it finds nothing to change');
  const a5 = lastLine(paste(B['5-undo'], db));
  check(/^UNDONE \|/.test(a5) && sum(db) === m0, 'UNDO: the history is byte for byte what it was before, every row\'s stamp too (' + a5.split(' | ')[1] + ')');
  const a5b = lastLine(paste(B['5-undo'], db));
  check(/^NOTHING WAS UNDONE \|/.test(a5b) && sum(db) === m0, 'UNDO again: nothing was undone, and it says so');
  paste(B['2-plan'], db);
  const a4c = lastLine(paste(B['4-apply'], db)), r2 = reader(before, rowsOf(db));
  check(/^APPLIED \|.* a copy kept as run 2 \|/.test(a4c) && !r2.fails.length && sum(db, true) === mAb, 'the fix applies again after an undo, as run 2, to the same history', r2.fails.join('\n'));
  const a6 = lastLine(paste(B['6-clean-up'], db));
  check(/^the helper tables of this fix are gone/.test(a6) && psql("select count(*) from information_schema.schemata where schema_name = 'hfix';", db).trim() === '0' && sum(db, true) === mAb, 'CLEAN-UP: the helper schema is gone and the history is as applied');
  const a5c = paste(B['5-undo'], db);
  check(!!a5c.err && sum(db, true) === mAb, 'UNDO after the clean-up is an error that changes nothing');

  /* ---------- 8: a block cut short at every statement ---------- */
  const cuts = text => { const l = text.split('\n'), out = []; for (let i = 0; i < l.length - 2; i++) if (l[i].endsWith(';')) out.push(l.slice(0, i + 1).join('\n') + '\n'); return out; };
  const WORK = { '1-list': l => l.startsWith('('), '2-plan': l => l.startsWith('insert into hfix.state '), '4-apply': l => l.startsWith('select case when (select ok from st)'), '5-undo': l => l.startsWith('select case when (select ok from st)') };
  const whole = (cut, name) => { const all = B[name].split('\n'), lastWork = all.map((l, i) => WORK[name](l) ? i : -1).filter(i => i >= 0).pop(); return cut.split('\n').length - 1 > lastWork; };
  const ROAD = ['1-list', '2-plan', '4-apply'];
  let tried = 0; const wrong = [];
  for (const name of ['1-list', '2-plan', '4-apply', '5-undo']) for (const cut of cuts(B[name])) {
    const k = fresh('k'); tried++;
    for (const b of (name === '5-undo' ? ROAD : ROAD.slice(0, ROAD.indexOf(name)))) paste(B[b], k);
    const s0 = sum(k), s0b = sum(k, true);
    paste(cut, k);
    const s1 = sum(k), s1b = sum(k, true);
    for (const b of (name === '5-undo' ? [] : ROAD.slice(ROAD.indexOf(name) + 1))) paste(B[b], k);     // the owner carries on with the blocks after it, whole
    const s2b = sum(k, true), done = whole(cut, name), where = name + ' cut after ' + cut.trimEnd().split('\n').length + ' lines';
    if (!done && (s1 !== s0 || ((name === '1-list' || name === '2-plan') && s2b !== s0b))) wrong.push(where + ': an unfinished block led to a change');
    if (done && name === '5-undo' && s1 !== m0) wrong.push(where + ': the undo had done its work and the history is not what it was');
    if (done && name !== '5-undo' && s2b !== mAb) wrong.push(where + ': the block had done its work and the road did not end where the whole road ends');
    if (done && (name === '1-list' || name === '2-plan') && s1b !== s0b) wrong.push(where + ': the list or the plan changed the history');
  }
  psql(`drop database if exists ${BASE}_k;`, 'postgres');
  check(!wrong.length && tried >= 20, 'a block cut at any statement does its whole work or leaves the history alone (' + tried + ' cuts)', wrong.join('\n'));
}

/* ---------- 7: the guards ---------- */
{
  let db = fresh('g'), m = sum(db);
  const none = paste(B['4-apply'], db);
  check(!!none.err && sum(db) === m, 'APPLY with no list and no plan is an error that changes nothing');
  paste(B['1-list'], db);
  const noPlan = paste(B['4-apply'], db);
  check((!!noPlan.err || /^NOTHING WAS CHANGED/.test(lastLine(noPlan))) && sum(db) === m, 'APPLY after the list alone changes nothing');
  const refused = (what, sayCount) => {
    const p = lastLine(paste(B['2-plan'], db)), c = paste(B['3-count'], db).out, a = lastLine(paste(B['4-apply'], db));
    check(/^NO PLAN COULD BE MADE/.test(p) && sayCount.test(c) && /NOTHING CAN BE APPLIED/.test(c) && /^NOTHING WAS CHANGED/.test(a) && sum(db) === m, what + ': no plan, COUNT says why, APPLY changes nothing', [p, a].join('\n'));
  };
  psql('delete from hfix.list where ctid = (select min(ctid) from hfix.list);', db);
  refused('a list with one line gone', /THE LIST \| NOT WHOLE/);
  paste(B['1-list'], db);
  psql("update hfix.list set name = 'MTU MWINGINE' where ctid = (select min(ctid) from hfix.list where name <> '');", db);
  refused('a list with one name altered', /THE LIST \| NOT WHOLE/);
  paste(B['1-list'], db);
  psql("delete from settings where key = 'ANNUAL_HOLDERS_LOADED';", db);
  refused('the old record never loaded (no setting)', /OLD HISTORY \| NOT LOADED/);
  psql("insert into settings (key, value) values ('ANNUAL_HOLDERS_LOADED', '');", db);
  refused('the old record never loaded (an empty setting)', /OLD HISTORY \| NOT LOADED/);
  psql("update settings set value = '2026-11-10T08:00:00.000Z' where key = 'ANNUAL_HOLDERS_LOADED';", db);

  // APPLY asks every one of those again for itself: a good plan, and then the thing it stood on is taken away
  const afterPlan = (what, breakIt, mendIt) => {
    paste(B['1-list'], db); paste(B['2-plan'], db); psql(breakIt, db);
    const a = paste(B['4-apply'], db);
    check((!!a.err || /^NOTHING WAS CHANGED/.test(lastLine(a))) && sum(db) === m, what + ' after a good plan: APPLY changes nothing', lastLine(a));
    if (mendIt) psql(mendIt, db);
  };
  afterPlan('the list altered', "update hfix.list set name = 'MTU MWINGINE' where ctid = (select min(ctid) from hfix.list where name <> '');");
  afterPlan('a line of the list gone', 'delete from hfix.list where ctid = (select max(ctid) from hfix.list);');
  afterPlan('the plan\'s mark made another list\'s', "update hfix.state set v = 'another list' where k = 'planned';");
  afterPlan('the mark that the old record was loaded gone', "delete from settings where key = 'ANNUAL_HOLDERS_LOADED';", "insert into settings (key, value) values ('ANNUAL_HOLDERS_LOADED', '2026-11-10T08:00:00.000Z');");
  paste(B['1-list'], db);

  paste(B['2-plan'], db);
  const anOpen = psql("select count(*) from hfix.goes where to_date = '9999-12-31';", db).trim();
  if (anOpen === '0') console.log('SKIP  the plan of this list replaces no stretch that is still running: the guard on one cannot be tried');
  else {
    psql("update team_holders h set to_date = '2026-12-25' from (select team, role, from_date from hfix.goes where to_date = '9999-12-31' order by team limit 1) o where h.team = o.team and h.role = o.role and h.from_date = o.from_date;", db);
    m = sum(db);
    check(/^NOTHING WAS CHANGED/.test(lastLine(paste(B['4-apply'], db))) && sum(db) === m, 'the history moved after the plan (a running stretch was closed): APPLY changes nothing');
  }
  paste(B['2-plan'], db);
  psql("insert into team_holders (team, role, name, from_date, to_date, source) select team, role, 'SAFU YA BAADAYE', from_date + 3, from_date + 5, 'app' from hfix.comes where source = 'list' order by team, from_date limit 1;", db);
  m = sum(db);
  check(/^NOTHING WAS CHANGED/.test(lastLine(paste(B['4-apply'], db))) && sum(db) === m, 'the history moved after the plan (a new row inside a month that changes): APPLY changes nothing');
  const moved = rowsOf(db);
  paste(B['2-plan'], db);
  const late = lastLine(paste(B['4-apply'], db)), r3 = reader(moved, rowsOf(db));
  check(/^APPLIED \|/.test(late) && !r3.fails.length, 'a fresh plan on the moved history applies, and the reader agrees', r3.fails.join('\n'));
  psql("update team_holders h set name = h.name || ' X' from (select team, role, from_date from hfix.log where part = 'new' order by team, from_date limit 1) o where h.team = o.team and h.role = o.role and h.from_date = o.from_date;", db);
  m = sum(db);
  check(/^NOTHING WAS UNDONE/.test(lastLine(paste(B['5-undo'], db))) && sum(db) === m, 'the history moved after the apply: UNDO changes nothing');

  db = fresh('g'); paste(B['1-list'], db); paste(B['2-plan'], db);
  const inside = psql(`select team || '~' || role || '~' || from_date from hfix.comes c where source <> 'list' and not exists (select 1 from team_holders h where h.team = c.team and h.role = c.role and h.from_date = c.from_date) order by team, from_date limit 1;`, db).trim();
  if (!inside) console.log('SKIP  the plan of this list keeps no piece that begins on a day of its own: the guard on two rows of the same days cannot be tried');
  else {
    const [t, ro, d] = inside.split('~');
    psql(`insert into team_holders (team, role, name, from_date, to_date, source) values ('${t.replace(/'/g, "''")}', '${ro}', 'MTU WA KATI', '${d}', '${d}', 'app');`, db);
    m = sum(db);
    const p = lastLine(paste(B['2-plan'], db)), c = paste(B['3-count'], db).out, a = lastLine(paste(B['4-apply'], db));
    check(/^NO PLAN COULD BE MADE/.test(p) && /\| CLASH \| tell the chat \|/.test(c) && /^NOTHING WAS CHANGED/.test(a) && sum(db) === m, 'two rows that would cover the same days: no plan, COUNT says CLASH, APPLY changes nothing');
  }
  psql(`drop database if exists ${BASE}_g;`, 'postgres');
}

/* ---------- 9: the helper tables are private ---------- */
{
  const db = fresh('p'); paste(B['1-list'], db); paste(B['2-plan'], db); paste(B['4-apply'], db);
  const asRole = role => paste(`set role ${role}; select count(*) from hfix.list; select count(*) from hfix.log;`, db);
  const priv = psql("select has_schema_privilege('anon', 'hfix', 'usage') or has_schema_privilege('authenticated', 'hfix', 'usage');", db).trim();
  check(priv === 'f' && /permission denied for schema hfix/.test(asRole('anon').err || '') && /permission denied for schema hfix/.test(asRole('authenticated').err || ''),
    'the helper tables are private: the API\'s roles are refused at the schema, on a book that hands new tables and schemas to them');
  psql(`drop database if exists ${BASE}_p;`, 'postgres');
}

/* ---------- 10: the fingerprint does not depend on the book's sort order ---------- */
{
  let made = true;
  // a book that sorts text ignoring spaces and hyphens, as the live book's own locale does and the plain byte order does not
  try { mk(BASE + '_i', 'template0', " locale_provider icu icu_locale 'en-US-u-ka-shifted'"); } catch (e) { made = false; console.log('SKIP  this PostgreSQL has no ICU: the list was not tried on a book with another sort order (' + String(e.stderr || e.message).split('\n').filter(Boolean)[0] + ')'); }
  if (made) {
    const a = lastLine(paste(B['1-list'], BASE + '_i'));
    const orders = psql(`select (select string_agg(team, '|' order by team) from (select distinct team from hfix.list) t) = (select string_agg(team, '|' order by team collate "C") from (select distinct team from hfix.list) t);`, BASE + '_i').trim();
    if (orders !== 'f') console.log('SKIP  this book sorts the list\'s teams exactly as the plain order does: the fingerprint\'s own order was not put to the proof');
    else check(/^THE LIST IS WHOLE/.test(a), 'the list is whole on a book that sorts its teams in another order than the plain one (ICU, spaces and hyphens ignored)', a);
    psql(`drop database if exists ${BASE}_i;`, 'postgres');
  }
}

for (const s of ['', '_a']) psql(`drop database if exists ${BASE}${s};`, 'postgres');
if (!process.env.BLOCKS) fs.rmSync(OUT, { recursive: true, force: true });
console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nevery check passed' + (REAL ? '; the blocks to paste are in ' + OUT : ''));
process.exitCode = failed ? 1 : 0;
