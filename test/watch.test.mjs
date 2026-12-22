/* THE PERFORMANCE WATCH (handbook Part 266). The owner, 12 Dec 2026, the tasking, items 19 and 29:

     "underperformer warnings for managers/GMOs/OPMs by consistency/points, at Hope Admin"
     "field officers get points for portfolio calls and performance too, feeding a 'worst performers, recommended for termination' list at Hope Admin"

   Held here, through the real door (portalApi), with made-up people:
     - THE RULES (api/_lib/watch.js, pure): the bars and the weeks typed in Settings are read tolerantly; a person is flagged only when a bar is typed for their role, at
       least two weeks were measured and EVERY measured week was under it; a week that was not measured is never a nought; a leader is judged from the week they took up
       the role, an officer from the week they registered; a registered officer with no call in a week the book still holds is a measured zero; a switched-off account is
       not on the list; the rows are lowest first, and cut per role;
     - THE DOOR (hopeAdminWatch): the points of every week are the Points report's own (parts adding up to the total), the Hope Admin tab's gate, the view-only wall, no
       write of any kind, no access code or team code in the answer;
     - THE COST: a cold press reads each finished week's facts once (the Points report's own reads, week after week), a second press within the minute reads only the two
       small tables;
     - THE SOFT FAILURES: a register or a holders table that cannot be read is said, never a refusal of the whole list.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const Wt = await import('../api/_lib/watch.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const { NOW, W1, W2, W3, W4, T, PERF, KW, BR, CU, SETTINGS, book, BOARD, mk, ADMIN, HOLDER, VIEW, BYSTANDER } = await import('./watch-fixture.mjs');

/* ---------------- the rules ---------------- */

test('THE BARS: "ROLE=points" parts, any case, commas and blanks tolerated; a part that is not a role of the list or not a whole number from 1 is handed back, never read', () => {
  const ok = Wt.watchBarsOf('MANAGER=250; gmo = 200 ;\nField Officer: 1,000');
  assert.deepEqual(ok.bars, { 'MANAGER': 250, 'GMO': 200, 'FIELD OFFICER': 1000 });
  assert.deepEqual(ok.ignored, []);
  assert.equal(ok.source, 'saved');
  const bad = Wt.watchBarsOf('MANAGER=250; LEGAL=100; OPM=0; GMO=abc; BIKE; FIELD OFFICER=100001; =5; OPM=2.5');
  assert.deepEqual(bad.bars, { 'MANAGER': 250 }, 'only the one readable part stands');
  assert.deepEqual(bad.ignored, ['LEGAL=100', 'OPM=0', 'GMO=abc', 'BIKE', 'FIELD OFFICER=100001', '=5', 'OPM=2.5']);
  assert.equal(bad.source, 'saved');
  assert.equal(Wt.watchBarsOf('GMO=abc').source, 'invalid', 'nothing readable but something typed');
  assert.deepEqual(Wt.watchBarsOf('GMO=100; GMO=300').bars, { GMO: 300 }, 'a role typed twice keeps the last');
  for (const blank of ['', '   ', null, undefined]) assert.deepEqual(Wt.watchBarsOf(blank), { bars: {}, ignored: [], source: 'none' }, 'blank is no bars: no default is invented');
  assert.equal(Wt.watchBarsOf('A'.repeat(500)).ignored[0].length, 60, 'what is handed back is cut');
});

test('THE WEEKS: a whole number from two to eight, else four; the source says which', () => {
  assert.deepEqual(Wt.watchWeeksOf(''), { weeks: 4, source: 'none' });
  assert.deepEqual(Wt.watchWeeksOf(null), { weeks: 4, source: 'none' });
  assert.deepEqual(Wt.watchWeeksOf(' 6 '), { weeks: 6, source: 'saved' });
  assert.deepEqual(Wt.watchWeeksOf('2'), { weeks: 2, source: 'saved' });
  assert.deepEqual(Wt.watchWeeksOf('8'), { weeks: 8, source: 'saved' });
  for (const bad of ['1', '9', '0', '-3', '4.5', 'four', '3 weeks']) assert.deepEqual(Wt.watchWeeksOf(bad), { weeks: 4, source: 'invalid' }, bad);
});

test('THE ROLES: the four of the list, read from the first part of a registry role; nothing else is on it', () => {
  assert.equal(Wt.watchRoleOf('gmo'), 'GMO');
  assert.equal(Wt.watchRoleOf(' Field   Officer - KONGOWE '), 'FIELD OFFICER');
  assert.equal(Wt.watchRoleOf('Manager - MBEZI'), 'MANAGER');
  for (const no of ['CREDIT ANALYST', 'RECOVERY OFFICER', 'LEGAL', '', null, undefined, 'MANAGER GENERAL']) assert.equal(Wt.watchRoleOf(no), '', String(no));
  assert.deepEqual(Wt.WATCH_ROLES, ['GMO', 'OPM', 'MANAGER', 'FIELD OFFICER']);
});

/** One person's week as the Points report gives it. */
const P = (key, role, parts, total, extra = {}) => ({ key, name: key, role, teams: [], parts: { calls: null, performance: null, checklist: null, followup: null, ...parts }, total, facts: { calls: null, perf: null }, ...extra });
const WK = (week, people, callsState = 'kept') => ({ week, callsState, people });
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const of = (a, key) => a.rows.find(r => r.key === key);

test('FLAGGED ONLY WHEN: a bar is typed for the role, two weeks or more were measured, and EVERY measured week was under it; one good week clears a person', () => {
  const mk = (...tot) => tot.map((t, i) => WK('2026-12-0' + (i + 1), t == null ? [] : [P('LEADER', 'MANAGER', { performance: t }, t)]));
  const run = (weeks, bars) => Wt.watchAssemble(freeze({ weeks, bars, roster: [], starts: {} }));
  assert.equal(of(run(mk(100, 120, 90), { MANAGER: 150 }), 'LEADER').status, 'under', 'under in all three');
  assert.equal(of(run(mk(100, 200, 90), { MANAGER: 150 }), 'LEADER').status, 'some', 'one good week and it is no longer a flag');
  assert.equal(of(run(mk(100, 200, 90), { MANAGER: 150 }), 'LEADER').below, 2);
  assert.equal(of(run(mk(200, 300, 250), { MANAGER: 150 }), 'LEADER').status, 'ok');
  assert.equal(of(run(mk(100, 120, 90), {}), 'LEADER').status, 'nobar', 'no bar typed: the facts only, never a flag');
  assert.equal(of(run(mk(100, 120, 90), { GMO: 500 }), 'LEADER').status, 'nobar', 'a bar for another role is no bar for this one');
  assert.equal(of(run(mk(100, null, null), { MANAGER: 150 }), 'LEADER').status, 'few', 'one measured week is too few to show consistency');
  assert.equal(of(run(mk(100, 150, 400), { MANAGER: 150 }), 'LEADER').below, 1, 'exactly on the bar is not under it');
  const none = run([WK('2026-12-01', [P('LEADER', 'MANAGER', {}, null)]), WK('2026-12-08', [])], { MANAGER: 150 });
  assert.equal(of(none, 'LEADER').status, 'none');
  assert.equal(of(none, 'LEADER').avg, null);
  assert.equal(Wt.WATCH_MIN_MEASURED, 2);
});

test('A WEEK THAT WAS NOT MEASURED IS NEVER A NOUGHT: a leader with no team results that week reads "unmeasured", one not on that week at all "absent"; neither is a bad week', () => {
  const weeks = [
    WK('2026-12-01', [P('LEADER', 'GMO', { performance: 100 }, 100)]),
    WK('2026-12-08', [P('LEADER', 'GMO', { performance: null, calls: 3 }, 3)]),     // the team's results were not stamped: only their own calls are known
    WK('2026-12-15', []),
    WK('2026-12-22', [P('LEADER', 'GMO', { performance: 90 }, 90)]),
  ];
  const a = Wt.watchAssemble(freeze({ weeks, bars: { GMO: 150 }, roster: [], starts: {} }));
  const l = of(a, 'LEADER');
  assert.deepEqual(l.w.map(x => x.s), ['measured', 'unmeasured', 'absent', 'measured']);
  assert.equal(l.measured, 2); assert.equal(l.below, 2); assert.equal(l.avg, 95); assert.equal(l.status, 'under');
  assert.equal(l.w[1].t, undefined, 'an unmeasured week carries no total to be mistaken for a figure');
});

test('A LEADER IS JUDGED FROM THE WEEK THEY TOOK UP THE ROLE: a week that began before it is not theirs (Teams & Staff names today\'s leader for every week)', () => {
  const people = [P('NEW MANAGER', 'MANAGER', { performance: 40 }, 40)];
  const weeks = ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22'].map(w => WK(w, people));
  const a = Wt.watchAssemble(freeze({ weeks, bars: { MANAGER: 100 }, roster: [], starts: { 'MANAGER|NEW MANAGER': '2026-12-15' } }));
  const l = of(a, 'NEW MANAGER');
  assert.deepEqual(l.w.map(x => x.s), ['before', 'before', 'measured', 'measured'], 'the week that began on the day they started is theirs');
  assert.equal(l.measured, 2);
  const mid = Wt.watchAssemble(freeze({ weeks, bars: { MANAGER: 100 }, roster: [], starts: { 'MANAGER|NEW MANAGER': '2026-12-16' } }));
  assert.deepEqual(of(mid, 'NEW MANAGER').w.map(x => x.s), ['before', 'before', 'before', 'measured'], 'a week begun before the start day is part their predecessor\'s: left out');
  const unknown = Wt.watchAssemble(freeze({ weeks, bars: { MANAGER: 100 }, roster: [], starts: {} }));
  assert.equal(of(unknown, 'NEW MANAGER').measured, 4, 'a start day nobody can tell leaves every week counted');
});

test('AN OFFICER: the calls of the week are the figure that must be measured; a registered officer with no call in a week the book holds is a MEASURED ZERO; where the calls are gone they are not measured', () => {
  const asha = wk => P('ASHA', 'FIELD OFFICER', { calls: wk }, wk);
  const weeks = [
    WK('2026-12-01', [], 'gone'),
    WK('2026-12-08', [asha(150)], 'kept'),
    WK('2026-12-15', [], 'kept'),                                   // on the register and absent from the board: nobody on it is nothing
    WK('2026-12-22', [P('ASHA', 'FIELD OFFICER', { checklist: 8 }, 8)], 'live'),   // ticked some tasks, rang nobody: the calls are zero
  ];
  const roster = [{ key: 'ASHA', name: 'ASHA', team: 'KONGOWE', since: '2026-10-01' }, { key: 'FARAJA', name: 'FARAJA', team: 'MBEZI', since: '2026-10-01' }];
  const a = Wt.watchAssemble(freeze({ weeks, bars: { 'FIELD OFFICER': 100 }, roster, starts: {} }));
  const as = of(a, 'ASHA');
  assert.deepEqual(as.w.map(x => x.s), ['absent', 'measured', 'measured', 'measured'], 'the week whose calls are gone is not measured');
  assert.deepEqual(as.w.map(x => x.t), [undefined, 150, 0, 8]);
  assert.deepEqual(as.w.map(x => x.c), [undefined, 150, 0, 0]);
  assert.equal(as.teams, 'KONGOWE', 'the team an officer registered under');
  assert.equal(as.below, 2); assert.equal(as.status, 'some');
  const fa = of(a, 'FARAJA');
  assert.deepEqual(fa.w.map(x => x.s), ['absent', 'measured', 'measured', 'measured'], 'registered and never rang: zeros, in the weeks the book holds');
  assert.equal(fa.status, 'under'); assert.equal(fa.avg, 0);
  const goneAll = Wt.watchAssemble(freeze({ weeks: weeks.map(w => ({ ...w, callsState: 'gone' })), bars: { 'FIELD OFFICER': 100 }, roster, starts: {} }));
  assert.equal(of(goneAll, 'FARAJA').measured, 0, 'no week of calls in the book: not one week is judged');
  assert.equal(of(goneAll, 'ASHA').status, 'none');
});

test('AN OFFICER IS JUDGED FROM THE WEEK THEY REGISTERED; a switched-off account is not on the list at all; an officer who is not on the register and has no row is not expected to call', () => {
  const weeks = ['2026-12-01', '2026-12-08', '2026-12-15'].map(w => WK(w, [P('GONE', 'FIELD OFFICER', { calls: 5 }, 5), P('NEWBIE', 'FIELD OFFICER', { calls: 2 }, 2)]));
  const a = Wt.watchAssemble(freeze({ weeks, bars: { 'FIELD OFFICER': 100 }, off: ['gone'],
    roster: [{ key: 'NEWBIE', name: 'NEWBIE', team: null, since: '2026-12-09' }, { key: 'GONE', name: 'GONE', team: null, since: '2026-01-01' }, { key: 'LATE', name: 'LATE', team: null, since: '2026-12-16' }], starts: {} }));
  assert.equal(of(a, 'GONE'), undefined, 'switched off: nowhere on the list, though the book holds their calls and the register names them');
  assert.deepEqual(of(a, 'NEWBIE').w.map(x => x.s), ['before', 'before', 'measured'], 'registered on the 9th: the week begun on the 8th is not theirs');
  assert.deepEqual(of(a, 'LATE').w.map(x => x.s), ['before', 'before', 'before'], 'registered after every week began');
  const unreg = Wt.watchAssemble(freeze({ weeks: [WK('2026-12-01', [P('X', 'FIELD OFFICER', { calls: 5 }, 5)]), WK('2026-12-08', [])], bars: {}, roster: [], starts: {} }));
  assert.deepEqual(of(unreg, 'X').w.map(x => x.s), ['measured', 'absent'], 'not on the register and not on the board: not a zero');
});

test('WHO IS ON THE LIST: the four roles only; the role and the teams are the newest week\'s; a person who is on the register but wears another role in the book is an officer', () => {
  const weeks = [
    WK('2026-12-01', [P('MOVER', 'MANAGER', { performance: 100 }, 100, { teams: ['OLD'] }), P('ANALYST', 'CREDIT ANALYST', { performance: 100 }, 100), P('ODD', 'OFFICER OF SORTS', { calls: 5 }, 5)]),
    WK('2026-12-08', [P('MOVER', 'GMO', { performance: 100 }, 100, { teams: ['NEW', 'NEWER'] }), P('ANALYST', 'CREDIT ANALYST', { performance: 100 }, 100), P('ODD', 'OFFICER OF SORTS', { calls: 5 }, 5)]),
  ];
  const a = Wt.watchAssemble(freeze({ weeks, bars: {}, roster: [{ key: 'ODD', name: 'ODD', team: 'KONGOWE', since: null }], starts: {} }));
  assert.deepEqual(a.rows.map(r => r.key).sort(), ['MOVER', 'ODD']);
  assert.equal(of(a, 'MOVER').role, 'GMO'); assert.equal(of(a, 'MOVER').teams, 'NEW, NEWER');
  assert.equal(of(a, 'ODD').role, 'FIELD OFFICER');
  assert.equal(a.counts.byRole.GMO.people, 1); assert.equal(a.counts.byRole['FIELD OFFICER'].people, 1); assert.equal(a.counts.byRole.OPM.people, 0);
});

test('THE ORDER: those to look at first on top (flagged, then some weeks under, then the facts of a role with no bar, then the ones who are fine, then the too few weeks, then none); lowest average first within a group', () => {
  const roles = ['MANAGER', 'GMO'];
  const p = (key, role, ...tot) => tot.map((t, i) => ({ week: i, row: t == null ? null : P(key, role, { performance: t }, t) }));
  const defs = [['FINE', 'MANAGER', 300, 300], ['UNDER-MORE', 'MANAGER', 10, 20], ['UNDER-LESS', 'MANAGER', 50, 60], ['SOME', 'MANAGER', 10, 400], ['NOBAR', 'GMO', 5, 6], ['FEW', 'MANAGER', 1, null], ['NONE', 'MANAGER', null, null]];
  const people = i => defs.map(d => (d[2 + i] == null ? null : P(d[0], d[1], { performance: d[2 + i] }, d[2 + i]))).filter(Boolean);
  const weeks = [WK('2026-12-01', people(0)), WK('2026-12-08', people(1))];
  weeks[0].people.push(P('NONE', 'MANAGER', {}, null));
  const a = Wt.watchAssemble(freeze({ weeks, bars: { MANAGER: 100 }, roster: [], starts: {} }));
  assert.deepEqual(a.rows.map(r => [r.key, r.status]), [['UNDER-MORE', 'under'], ['UNDER-LESS', 'under'], ['SOME', 'some'], ['NOBAR', 'nobar'], ['FINE', 'ok'], ['FEW', 'few'], ['NONE', 'none']]);
  assert.ok(roles.length);
});

test('THE CUT: the lowest eighty of each role are sent and the rest counted and said; the counts cover everybody', () => {
  const people = [];
  for (let i = 0; i < 85; i++) people.push(P('M' + String(i).padStart(3, '0'), 'MANAGER', { performance: i }, i));
  for (let i = 0; i < 3; i++) people.push(P('G' + i, 'GMO', { performance: 500 + i }, 500 + i));
  const a = Wt.watchAssemble(freeze({ weeks: [WK('2026-12-01', people), WK('2026-12-08', people)], bars: { MANAGER: 1000 }, roster: [], starts: {} }));
  assert.equal(a.rows.filter(r => r.role === 'MANAGER').length, Wt.WATCH_SHOWN);
  assert.deepEqual(a.cut, { MANAGER: 5 });
  assert.equal(a.rows[0].key, 'M000', 'lowest first');
  assert.ok(!a.rows.some(r => r.key === 'M084'), 'the highest managers are the ones cut');
  assert.equal(a.counts.byRole.MANAGER.people, 85); assert.equal(a.counts.byRole.MANAGER.under, 85); assert.equal(a.counts.people, 88);
});

test('NOTHING GIVEN IS CHANGED, and nothing throws on what a hand-edited book might hand over', () => {
  assert.deepEqual(Wt.watchAssemble({}).rows, []);
  assert.deepEqual(Wt.watchAssemble(null).weeks, []);
  const odd = Wt.watchAssemble(freeze({ weeks: [{ week: '2026-12-01', people: [{ name: 'NO KEY', role: 'GMO' }, { key: '', name: '', role: 'GMO' }, P('OK', 'GMO', { performance: 'x' }, 'x')] }], bars: { GMO: NaN }, roster: [null, {}], starts: null }));
  assert.ok(Array.isArray(odd.rows));
});

/* ---------------- the door ---------------- */

const run = (db, user = ADMIN, args = {}, now = NOW) => portalApi(db, user, 'hopeAdminWatch', args, now);
const rowOf = (a, name) => a.rows.find(r => r.name === name);
const cells = r => r.w.map(x => (x.s === 'measured' ? x.t : x.s));

test('THE DOOR: registered, the Hope Admin tab\'s, a read (never audited); a person without the tab is turned away; a view-only code reads', async () => {
  assert.ok(PORTAL_FUNCTIONS.includes('hopeAdminWatch'));
  assert.ok(!AUDITED.has('hopeAdminWatch'), 'it writes nothing');
  await assert.rejects(run(mk(), BYSTANDER), /not open to your role|Ukurasa huu/);
  assert.ok((await run(mk(), HOLDER)).rows.length, 'a role ticked for the tab reads it');
  assert.ok((await run(mk(), VIEW)).rows.length, 'a view-only code reads: it changes nothing');
  assert.ok((await run(mk(), ADMIN)).rows.length);
});

test('THE LIST, BY HAND: every person, every week, the order, the average and where each one stands', async () => {
  const a = await run(mk());
  assert.deepEqual(a.weeks, [W1, W2, W3, W4]);
  assert.deepEqual(a.rows.map(r => [r.name, r.status]), [
    ['MUSA MANAGER', 'under'], ['FARAJA OFFICER', 'under'], ['BAKARI OFFICER', 'under'], ['MARY MANAGER', 'under'],
    ['GRACE GMO', 'some'], ['OLGA OPM', 'nobar'], ['ASHA OFFICER', 'ok'], ['PETRO MANAGER', 'ok'], ['WANDA GMO', 'ok'], ['CHARLES OFFICER', 'few']]);
  assert.deepEqual(cells(rowOf(a, 'MUSA MANAGER')), [150, 180, 120, 210]);
  assert.equal(rowOf(a, 'MUSA MANAGER').avg, 165); assert.equal(rowOf(a, 'MUSA MANAGER').below, 4); assert.equal(rowOf(a, 'MUSA MANAGER').bar, 250);
  assert.deepEqual(cells(rowOf(a, 'MARY MANAGER')), ['before', 'before', 60, 90], 'the weeks before she took the role are not hers');
  assert.equal(rowOf(a, 'MARY MANAGER').avg, 75);
  assert.deepEqual(cells(rowOf(a, 'GRACE GMO')), [225, 225, 90, 162], 'two teams: the ratio of the sums, and her own 12 calls of the last week are points');
  assert.equal(rowOf(a, 'GRACE GMO').avg, 175.5); assert.equal(rowOf(a, 'GRACE GMO').below, 2); assert.equal(rowOf(a, 'GRACE GMO').teams, 'KONGOWE, MBEZI');
  assert.deepEqual(cells(rowOf(a, 'PETRO MANAGER')), [300, 'unmeasured', 300, 300], 'the week with no team results stamped is "not measured", not a nought');
  assert.deepEqual(cells(rowOf(a, 'OLGA OPM')), [300, 'unmeasured', 300, 300]);
  assert.equal(rowOf(a, 'OLGA OPM').bar, null, 'no OPM bar typed');
  assert.deepEqual(cells(rowOf(a, 'ASHA OFFICER')), ['absent', 150, 120, 130], 'the week whose calls are gone is not measured');
  assert.equal(rowOf(a, 'ASHA OFFICER').avg, 133.3);
  assert.deepEqual(cells(rowOf(a, 'BAKARI OFFICER')), ['absent', 20, 10, 0], 'on the register and not on the live board: a measured zero');
  assert.deepEqual(cells(rowOf(a, 'FARAJA OFFICER')), ['absent', 0, 0, 0], 'on the register and never rang');
  assert.equal(rowOf(a, 'FARAJA OFFICER').teams, 'MBEZI', 'the team the officer registered under');
  assert.deepEqual(cells(rowOf(a, 'CHARLES OFFICER')), ['before', 'before', 'before', 0], 'registered on the 10th: the week begun on the 7th is not his');
  assert.equal(rowOf(a, 'DINA OFFICER'), undefined, 'a switched-off account is nowhere on the list');
  assert.deepEqual(a.counts.byRole.MANAGER, { people: 3, under: 2, measured: 3 });
  assert.equal(a.counts.byRole['FIELD OFFICER'].under, 2);
  assert.deepEqual(a.cut, {});
});

test('THE POINTS ARE THE POINTS REPORT\'S: the same week, the same person, the same total and parts', async () => {
  const w = await run(mk());
  const rep = await portalApi(mk(), ADMIN, 'pointsReport', { weekOf: W4 }, NOW);
  for (const name of ['MUSA MANAGER', 'GRACE GMO', 'ASHA OFFICER', 'PETRO MANAGER']) {
    const mine = rowOf(w, name).w[3], theirs = rep.rows.find(r => r.name === name);
    assert.equal(mine.t, theirs.total, name + ': the watch\'s week is the report\'s total');
    assert.equal(mine.c, theirs.parts.calls, name + ': calls');
    assert.equal(mine.pp, theirs.parts.performance, name + ': performance points');
  }
  assert.equal(rowOf(w, 'GRACE GMO').w[3].sa, 50, 'the percentages of target are carried for the drawer'); assert.equal(rowOf(w, 'GRACE GMO').w[3].co, 50); assert.equal(rowOf(w, 'GRACE GMO').w[3].re, 50);
});

test('THE WEIGHTS ARE THE POINTS REPORT\'S: what the admin saves on the Points report changes the watch\'s points the same way, and clearing them brings the starting values back', async () => {
  const db = mk();
  const before = rowOf(await run(db), 'ASHA OFFICER').w[3].t;
  const weights = { calls: 2, performance: 0, perfCap: 100, checklist: 1, checklistLate: 0, followup: 5, followupPaid: 0 };   // every weight is sent: the seventh came with the visit check
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'weights', weights }, NOW);
  const w = await run(db);
  const rep = await portalApi(db, ADMIN, 'pointsReport', { weekOf: W4 }, NOW);
  for (const name of ['ASHA OFFICER', 'MUSA MANAGER', 'GRACE GMO', 'PETRO MANAGER']) {
    assert.equal(rowOf(w, name).w[3].t, rep.rows.find(r => r.name === name).total, name + ': the same total as the report under the same weights');
  }
  assert.equal(rowOf(w, 'ASHA OFFICER').w[3].t, 260, 'a call is two points now: 130 calls');
  assert.notEqual(rowOf(w, 'ASHA OFFICER').w[3].t, before);
  assert.equal(rowOf(w, 'MUSA MANAGER').w[3].t, 0, 'a weight of nought for performance is a measured nought, not a week that was not measured');
  await portalApi(db, ADMIN, 'pointsConfigClear', { what: 'weights' }, NOW);
  assert.equal(rowOf(await run(db), 'ASHA OFFICER').w[3].t, before, 'cleared: the starting values again');
});

test('A LEADER WHO SIGNS IN TO HOPE CALLS IS NOT AN OFFICER: a manager on the call app\'s register who holds no team is on no list, and a second holding does not shorten the first', async () => {
  const w = await run(mk());
  assert.equal(rowOf(w, 'HAMISI MANAGER'), undefined, 'a leader of the register is never read as a field officer, never flagged for termination');
  assert.equal(w.counts.byRole['FIELD OFFICER'].people, 4, 'ASHA, BAKARI, FARAJA, CHARLES: nobody else');
  assert.deepEqual(cells(rowOf(w, 'MUSA MANAGER')), [150, 180, 120, 210], 'the role began on 5 Jan 2025: a second holding from 14 Dec does not make the earlier weeks "before" him');
});

test('THE BARS ARE THE OWNER\'S, BLANK UNTIL TYPED: with none nobody is flagged, the list still ranks the lowest averages; typing one shows at once; a part not read is said', async () => {
  const none = await run(mk({ settings: [] }));
  assert.ok(none.rows.every(r => r.status !== 'under' && r.status !== 'some' && r.status !== 'ok'), 'no bar, no verdict');
  assert.ok(none.rows.every(r => r.bar === null && r.below === 0));
  assert.deepEqual(none.rows.slice(0, 3).map(r => r.name), ['FARAJA OFFICER', 'BAKARI OFFICER', 'MARY MANAGER'], 'lowest average first: 0, 10, 75');
  assert.equal(none.barsSource, 'none'); assert.deepEqual(none.bars, {});
  const bad = await run(mk({ settings: [{ key: 'WATCH_BARS', value: 'MANAGER=250; PILOT=3; GMO=lots' }] }));
  assert.deepEqual(bad.bars, { MANAGER: 250 }); assert.deepEqual(bad.barsIgnored, ['PILOT=3', 'GMO=lots']);
  assert.equal(rowOf(bad, 'MUSA MANAGER').status, 'under'); assert.equal(rowOf(bad, 'GRACE GMO').status, 'nobar');
  // a typed bar reaches the next press at once: the facts are kept a minute, the Settings are not part of them
  const db = mk({ settings: [] });
  assert.equal(rowOf(await run(db), 'MUSA MANAGER').status, 'nobar');
  await portalApi(db, ADMIN, 'settingSet', { key: 'WATCH_BARS', value: 'MANAGER=250' }, NOW);
  const again = await run(db);
  assert.equal(rowOf(again, 'MUSA MANAGER').status, 'under', 'the facts are the same minute\'s; the bar is read fresh');
});

test('THE WEEKS: three finished weeks when Settings say three; a number that is not read is said and four are looked at', async () => {
  const three = await run(mk({ settings: SETTINGS({ WATCH_WEEKS: '3' }) }));
  assert.deepEqual(three.weeks, [W2, W3, W4]); assert.deepEqual(three.weeksSetting, { weeks: 3, source: 'saved' });
  assert.ok(three.rows.every(r => r.w.length === 3));
  const bad = await run(mk({ settings: SETTINGS({ WATCH_WEEKS: '12' }) }));
  assert.equal(bad.weeks.length, 4); assert.deepEqual(bad.weeksSetting, { weeks: 4, source: 'invalid' });
  assert.deepEqual((await run(mk())).weeksSetting, { weeks: 4, source: 'none' });
});

test('ONLY FINISHED WEEKS: the running week is never looked at, on any day of it', async () => {
  for (const day of ['2026-12-21T09:00:00Z', '2026-12-24T09:00:00Z', '2026-12-27T20:00:00Z']) {
    const a = await run(mk(), ADMIN, {}, Date.parse(day));
    assert.equal(a.weeks[a.weeks.length - 1], W4, day);
  }
  const next = await run(mk(), ADMIN, {}, Date.parse('2026-12-28T09:00:00Z'));
  assert.equal(next.weeks[next.weeks.length - 1], '2026-12-21', 'the next Monday: the week that has just ended is the newest');
});

test('WHAT EACH WEEK WAS MADE FROM is said: where the calls of a week are gone and where the team results could not be read', async () => {
  const a = await run(mk());
  assert.deepEqual(a.weekInfo.map(w => w.calls), ['gone', 'kept', 'kept', 'live']);
  assert.deepEqual(a.weekInfo.map(w => w.performance), ['ok', 'ok', 'ok', 'ok']);
  assert.deepEqual(a.weekInfo.map(w => w.end), ['2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20']);
  const noPerf = await run(mk({}, { missingTables: ['performance_records'] }));
  assert.ok(noPerf.weekInfo.every(w => w.performance === 'missing'), 'the table is not there: said for every week');
  assert.ok(noPerf.rows.filter(r => r.role !== 'FIELD OFFICER').every(r => r.measured === 0), 'and no leader is judged on what was never measured');
});

test('SOFT FAILURES: a register or a holders table that cannot be read is said and the list is still drawn', async () => {
  const noRegister = await run(mk({}, { missingTables: ['call_users'] }));
  assert.ok(noRegister.notes.some(n => /waliosajiliwa|registered officers/.test(n)));
  assert.equal(rowOf(noRegister, 'FARAJA OFFICER'), undefined, 'an officer who is only on the register is not on a list the register could not be read for');
  assert.ok(rowOf(noRegister, 'MUSA MANAGER'), 'the leaders are there');
  const noHolders = await run(mk({}, { missingTables: ['team_holders'] }));
  assert.ok(noHolders.notes.some(n => /walianza wadhifa|took up their role/.test(n)));
  assert.deepEqual(cells(rowOf(noHolders, 'MARY MANAGER')), [300, 270, 60, 90], 'with no start days every week counts for every leader: MBEZI\'s record is hers from the first');
  assert.deepEqual((await run(mk())).notes, [], 'nothing said when nothing failed');
});

test('THE COST: a cold press reads every finished week once and the two small tables; a second press within the minute reads only those two; nothing is written; the Settings are one memo', async () => {
  const db = mk();
  const log = []; const from = db.from.bind(db);
  db.from = name => { log.push(name); return from(name); };
  await run(db);
  const cold = {}; for (const t of log) cold[t] = (cold[t] || 0) + 1;
  assert.equal(cold.performance_records, 4, 'one read of the team results for each of the four weeks');
  assert.equal(cold.team_holders, 1); assert.equal(cold.call_users, 4 + 1, 'the Points report\'s own role read for each week, and the register once');
  assert.equal(cold.points_call_weeks, 4);
  assert.ok((cold.teams || 0) <= 1, 'the teams are the memo\'s');
  log.length = 0;
  await run(db);
  const warm = {}; for (const t of log) warm[t] = (warm[t] || 0) + 1;
  assert.deepEqual(warm, { call_users: 1, team_holders: 1 }, 'warm: the register and the holders, nothing more');
  // shares the Points report's own cache: a week Finance just opened is already here
  const db2 = mk();
  await portalApi(db2, ADMIN, 'pointsReport', { weekOf: W4 }, NOW);
  const log2 = []; const from2 = db2.from.bind(db2);
  db2.from = name => { log2.push(name); return from2(name); };
  await run(db2);
  assert.equal(log2.filter(n => n === 'performance_records').length, 3, 'the last week was already in hand from the report: three weeks are read, not four');
  // and nothing was written anywhere
  const before = JSON.stringify(['settings', 'points_payouts', 'audit_log', 'call_users', 'team_holders'].map(t => db2._dump(t)));
  await run(db2);
  assert.equal(JSON.stringify(['settings', 'points_payouts', 'audit_log', 'call_users', 'team_holders'].map(t => db2._dump(t))), before);
});

test('NO ACCESS CODE OR TEAM CODE LEAVES: the answer carries names, roles, teams and figures, nothing a person signs in with', async () => {
  const db = mk({ access_codes: [{ code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE'], tabs: ['hopeadmin'] }] });
  const text = JSON.stringify(await run(db));
  for (const secret of ['ZQ-GMO-3310', 'KON 1', 'MBE 1', 'TEG 1']) assert.ok(!text.includes(secret), secret);
  assert.ok(!/"(?:code|team_code|access_code|device_id|phone)"/.test(text));
});

test('THE REGISTRATION OF THE WATCH: the page asks for it as a read (READ_FNS), the module and the screens are wired', () => {
  const app = fs.readFileSync(new URL('../public/app.html', import.meta.url), 'utf8');
  const m = app.match(/var READ_FNS = \{([^}]*)\}/);
  assert.ok(m && /\bhopeAdminWatch:1\b/.test(m[1]), 'a function that only reads is on READ_FNS, so a press does not wipe the page\'s answer cache');
  const mod = fs.readFileSync(new URL('../public/mod/hopeadmin.js', import.meta.url), 'utf8');
  assert.ok(/srv\('hopeAdminWatch'/.test(mod), 'the Hope Admin module asks for it');
  // the two Settings rows the owner types are the two the server reads, in a group of their own
  const adm = fs.readFileSync(new URL('../public/mod/admin.js', import.meta.url), 'utf8');
  assert.equal(Wt.WATCH_BARS_KEY, 'WATCH_BARS'); assert.equal(Wt.WATCH_WEEKS_KEY, 'WATCH_WEEKS');
  assert.match(adm, /id:'performanceWatch'/);
  assert.match(adm, /key:'WATCH_BARS', label:[^\n]*type:'text', dflt:''/);
  assert.match(adm, /key:'WATCH_WEEKS', label:[^\n]*type:'number', dflt:'4'/);
  const barsField = adm.slice(adm.indexOf("key:'WATCH_BARS'"), adm.indexOf("key:'WATCH_WEEKS'"));
  assert.ok(barsField.length > 200 && !/\d/.test(barsField), 'the box of the bars says no number: the bars are the owner\'s and none is suggested');
  assert.equal(Wt.WATCH_WEEKS_DEFAULT, 4, 'the box shows the four the server uses');
});
