/* THE ANNUAL REPORT, MONTH BY MONTH: WHO LED A TEAM THAT MONTH (handbook Part 333).
 *
 * "So i think now in the annual report i dont have doubt of finding manager, gmo, and opm reports okay in the ppt too?
 *  Even the PMO, For them am not giving previous data but changes in codes should now take effect - and because we have their start dates in hr database
 *  we know their start points." -- the owner, 26 Dec 2026.
 *
 * What this file holds, through the real portal door (portalApi) on a made-up book:
 *   - a change of a PMO's access code is on record the day it is made, each PMO is credited with their own months, and a later change never moves an earlier month;
 *   - a team's empty PMO seat is on record from the first look, so a team given its first PMO later keeps its earlier months nobody's;
 *   - THE START POINT: a month nothing is on record for goes to the PMO next on record for the team, never before the day HR says they started; what the
 *     record holds stands whatever HR says; a start that is not known leaves the month where it fell, and the tab says how many and whose;
 *   - only the PMO's column is read that way: every other role's unrecorded months fall to today's holder, as they always did;
 *   - a database without the Staff ID column, without the history table, or with HR unreadable still answers, and says what it could not read;
 *   - a code limited to teams is told of its own teams' PMOs only;
 *   - what it costs: two small reads, and the sign-in code itself is never read by them;
 *   - a month's own sheet names the leaders OF THAT MONTH (the page's own code, run over the server's answer), and never disagrees with the Leaders report.
 * The PowerPoint's manager and PMO slides are in test/annualppt.test.mjs. Every name, team and number here is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { START_POINT_ROLES } = await import('../api/_lib/holders.js');

const at = s => Date.parse(s);
const NOW = at('2026-08-10T09:00:00Z');                 // the month being lived is August; January to July are finished
const OPEN = '9999-12-31';
const ADMIN = { code: 'ZQ-AD', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'upload', 'annual'] };
const ym = m => '2026-' + String(m).padStart(2, '0');
const months = (a, b, name) => { const o = {}; for (let m = a; m <= b; m++) o[ym(m)] = name; return o; };

/* A small book: every team sells once a month, so every month of the year so far has a cell to be credited with. */
function book({ teams, codes = [], staff = [], holders = [], years = [2026] }) {
  const loans = [];
  teams.forEach((t, i) => {
    for (const y of years) for (let m = 1; m <= (y === 2026 ? 8 : 12); m++) {
      loans.push({ id: 'L' + y + '-' + i + '-' + m, team: t.team, stage: 'approved', principal_amt: 400000 + 100000 * i + 10000 * m, loan_amt: 600000,
        approved_date: y + '-' + String(m).padStart(2, '0') + '-05', track_no: '1' });
    }
  });
  return {
    teams: teams.map(t => ({ region: 'NORTH', zone: null, opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, collection: null, legal: null, ...t })),
    loans, team_months: [],
    team_holders: holders.map(h => ({ source: 'workbook', ...h })),
    settings: [{ key: 'ANNUAL_HOLDERS_LOADED', value: 'test' }, { key: 'SALES_TARGET_WEEKLY', value: '250000' }],
    access_codes: codes.map(c => ({ tabs: [], ...c })),
    staff_registry: staff.map(s => ({ role: 'PMO COLLECTION', status: 'active', ...s })),
    roles: [], pmo_adjustments: [], repayment_snapshots: [], defaulter_snapshots: [],
  };
}
const pmoCode = (code, name, teams, staff_id) => ({ code, name, role: 'PMO COLLECTION', teams, ...(staff_id === undefined ? {} : { staff_id }) });
const annual = (db, user = ADMIN, year = 2026, now = NOW) => portalApi(db, user, 'annual', { year }, now);
/* Who the Leaders report credits with each month of a team, in one role: { '2026-02': name, ... }; a month nobody is credited with is not in it. */
const credited = (d, roleKey, team) => {
  const out = {};
  for (const r of d.leaders.roles.find(x => x.role === roleKey).rows) for (const s of r.stints) if (s.team === team) for (const m of s.months) out[m] = r.name;
  return out;
};
const holderRows = (db, team, role) => db._dump('team_holders').filter(r => r.team === team && r.role === role)
  .map(r => ({ name: r.name, from: String(r.from_date).slice(0, 10), to: String(r.to_date).slice(0, 10), source: r.source }))
  .sort((a, b) => a.from.localeCompare(b.from));
const noteOf = (d, re) => (d.notes || []).find(n => re.test(n)) || null;

/* ------------------------------------------------------------------------------------------------ a change of code */
const P1 = 'DEMO PMO ONE', P2 = 'DEMO PMO TWO';
function movingBook() {
  return book({
    teams: [{ team: 'NORTH ONE', opm: 'DEMO OPM ONE', gmo: 'DEMO GMO ONE', manager: 'DEMO MANAGER ONE' },
      { team: 'NORTH TWO', opm: 'DEMO OPM ONE', gmo: 'DEMO GMO ONE', manager: 'DEMO MANAGER ONE' },
      { team: 'SOUTH ONE', opm: 'DEMO OPM ONE', gmo: 'DEMO GMO ONE', manager: 'DEMO MANAGER TWO' }],
    codes: [pmoCode('ZQ-P1', P1, ['NORTH ONE'], 'DPM/001/2026'), pmoCode('ZQ-P2', P2, ['NORTH TWO'], 'DPM/002/2026')],
    staff: [{ id: 'DPM/001/2026', name: P1, reg_date: '2026-02-01' }, { id: 'DPM/002/2026', name: P2, reg_date: '2025-06-01' }],
  });
}
/* 10 March: the first look (recording begins). 15 June: NORTH ONE goes from PMO ONE's code to PMO TWO's, and PMO ONE is given SOUTH ONE, which had no PMO. */
async function moved() {
  const db = fakeDb(movingBook());
  await portalApi(db, ADMIN, 'saveTeam', { team: 'SOUTH ONE', teamCode: 'ABCDEFG' }, at('2026-03-10T09:00:00Z'));
  const first = JSON.parse(JSON.stringify(db._dump('team_holders')));
  await portalApi(db, ADMIN, 'saveAccessCode', { code: 'ZQ-P2', name: P2, role: 'PMO COLLECTION', teams: 'NORTH TWO, NORTH ONE' }, at('2026-06-15T09:00:00Z'));
  await portalApi(db, ADMIN, 'saveAccessCode', { code: 'ZQ-P1', name: P1, role: 'PMO COLLECTION', teams: 'SOUTH ONE' }, at('2026-06-15T09:05:00Z'));
  return { db, first };
}

test('a change of a PMO\'s access code is on record the day it is made, and each PMO is credited with their own months', async () => {
  const { db } = await moved();
  assert.deepEqual(holderRows(db, 'NORTH ONE', 'collection'), [
    { name: P1, from: '2026-03-10', to: '2026-06-14', source: 'app' }, { name: P2, from: '2026-06-15', to: OPEN, source: 'app' }], 'the save of the code wrote the change, the day it was made');
  assert.equal(db._dump('access_codes').find(c => c.code === 'ZQ-P1').staff_id, 'DPM/001/2026', 'and the code keeps its Staff ID through the change of teams');
  const d = await annual(db);
  assert.equal(d.thisYm, '2026-08');
  // NORTH ONE: PMO ONE to the end of May (the month a PMO held a team on its last day is theirs), PMO TWO from June; January is nobody's (below).
  assert.deepEqual(credited(d, 'pmo', 'NORTH ONE'), { ...months(2, 5, P1), ...months(6, 8, P2) });
  assert.deepEqual(credited(d, 'pmo', 'NORTH TWO'), months(1, 8, P2), 'the team that did not move is one PMO\'s all year');
  const rows = d.leaders.roles.find(r => r.role === 'pmo').rows;
  assert.deepEqual(rows.map(r => [r.name, r.months, r.teams]).sort(), [[P1, 7, 2], [P2, 8, 2]], 'two PMOs, each with the months and teams that were theirs');
  // each month of a PMO is the average of the teams they held THAT month: in March PMO TWO held one team, in July two
  const two = rows.find(r => r.name === P2);
  assert.equal(two.m['2026-03'].teams, 1); assert.equal(two.m['2026-07'].teams, 2);
});

test('a later change of code never moves an earlier month: the months before it stay with the PMO who was on record', async () => {
  const { db } = await moved();
  const before = await annual(db);
  // 10 August, today: NORTH TWO is taken from PMO TWO and given to PMO ONE
  await portalApi(db, ADMIN, 'saveAccessCode', { code: 'ZQ-P2', name: P2, role: 'PMO COLLECTION', teams: 'NORTH ONE' }, NOW);
  await portalApi(db, ADMIN, 'saveAccessCode', { code: 'ZQ-P1', name: P1, role: 'PMO COLLECTION', teams: 'SOUTH ONE, NORTH TWO' }, NOW + 1000);
  const after = await annual(db, ADMIN, 2026, NOW + 180000);
  assert.equal(after.teams.find(t => t.team === 'NORTH TWO').pmo, P1, 'the team is PMO ONE\'s today');
  // January and February were never on record (recording began on 10 March): they used to fall to whoever holds the team TODAY, so they would have moved to PMO ONE
  assert.deepEqual(credited(after, 'pmo', 'NORTH TWO'), { ...months(1, 7, P2), [ym(8)]: P1 }, 'January to July stay PMO TWO\'s; the month being lived is the new holder\'s');
  assert.deepEqual(credited(after, 'pmo', 'NORTH ONE'), credited(before, 'pmo', 'NORTH ONE'), 'and nothing else moved');
  // read a month later, August is whoever held the team on its last day: the new PMO
  const sept = await annual(db, ADMIN, 2026, at('2026-09-10T09:00:00Z'));
  assert.equal(credited(sept, 'pmo', 'NORTH TWO')[ym(8)], P1);
  assert.equal(credited(sept, 'pmo', 'NORTH TWO')[ym(7)], P2);
});

test('an empty PMO seat is on record from the first look, so a team given its first PMO later keeps its earlier months nobody\'s', async () => {
  const { db, first } = await moved();
  // the first look wrote who holds each seat that has somebody, and of the EMPTY seats the PMO's alone
  assert.deepEqual(START_POINT_ROLES, ['collection'], 'the PMO\'s column, and no other');
  assert.deepEqual(first.filter(r => r.team === 'SOUTH ONE').map(r => r.role + '=' + r.name).sort(), ['collection=', 'gmo=DEMO GMO ONE', 'manager=DEMO MANAGER TWO', 'opm=DEMO OPM ONE'],
    'SOUTH ONE had no PMO on 10 March and the record says so; its other empty seats (recovery, credit, bike...) are not written, as before');
  assert.deepEqual(holderRows(db, 'SOUTH ONE', 'collection'), [
    { name: '', from: '2026-03-10', to: '2026-06-14', source: 'app' }, { name: P1, from: '2026-06-15', to: OPEN, source: 'app' }], 'so its first PMO is a change like any other');
  const d = await annual(db);
  assert.deepEqual(credited(d, 'pmo', 'SOUTH ONE'), months(6, 8, P1), 'PMO ONE is credited from June, the month the team became theirs, though HR says they started in February');
  // a look that changes nobody writes nothing more, however often it is made
  const n = db._dump('team_holders').length;
  await portalApi(db, ADMIN, 'saveTeam', { team: 'SOUTH ONE', teamCode: 'ABCDEFH' }, at('2026-06-20T09:00:00Z'));
  assert.equal(db._dump('team_holders').length, n);
});

/* ------------------------------------------------------------------------------------------------ the start point */
const T = n => 'PLAIN ' + n;
function startBook() {
  const named = n => 'DEMO PMO ' + n;
  return book({
    teams: ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(n => ({ team: T(n), manager: 'DEMO MANAGER ONE', gmo: 'DEMO GMO ONE' })),
    codes: [
      pmoCode('ZQ-01', named('ONE'), [T('A')], 'DPM/001/2026'),            // started 20 April 2026
      pmoCode('ZQ-02', named('TWO'), [T('B')]),                            // a sign-in with no Staff ID
      pmoCode('ZQ-03', named('THREE'), [T('C')], 'DPM/003/2026'),          // HR holds the person, with no start date
      pmoCode('ZQ-04', named('FOUR'), [T('D')], 'DPM/004/2026'),           // a Staff ID HR does not hold
      pmoCode('ZQ-05', named('FIVE'), [T('E')], 'DPM/005/2026'),           // started in 2025
      pmoCode('ZQ-06', named('SIX'), [T('F')], 'DPM/006/2026'),            // two sign-ins under one name: 5 May and 3 March
      pmoCode('ZQ-16', named('SIX'), [], 'DPM/016/2026'),
      pmoCode('ZQ-07', named('SEVEN'), [T('G')], 'DPM/007/2026'),          // two sign-ins under one name, one of them with no Staff ID
      pmoCode('ZQ-17', named('SEVEN'), []),
      // a manager's sign-in with a Staff ID and a late start: the start point is not about managers
      { code: 'ZQ-M1', name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(T), staff_id: 'DMN/001/2026' },
    ],
    staff: [
      { id: 'DPM/001/2026', name: named('ONE'), reg_date: '2026-04-20' },
      { id: 'DPM/003/2026', name: named('THREE'), reg_date: null },
      { id: 'DPM/005/2026', name: named('FIVE'), reg_date: '2025-03-01' },
      { id: 'DPM/006/2026', name: named('SIX'), reg_date: '2026-05-05' },
      { id: 'DPM/016/2026', name: named('SIX'), reg_date: '2026-03-03' },
      { id: 'DPM/007/2026', name: named('SEVEN'), reg_date: '2026-06-01' },
      { id: 'DMN/001/2026', name: 'DEMO MANAGER ONE', role: 'MANAGER', reg_date: '2026-06-01' },
    ],
  });
}

test('the start point: with nothing on record a PMO is credited from the month HR says they started, never before', async () => {
  const d = await annual(fakeDb(startBook()));
  assert.deepEqual(credited(d, 'pmo', T('A')), months(4, 8, 'DEMO PMO ONE'), 'started on 20 April: April is theirs (they held the team on its last day), January to March are nobody\'s');
  assert.deepEqual(credited(d, 'pmo', T('E')), months(1, 8, 'DEMO PMO FIVE'), 'started in 2025: the whole year, as before');
  assert.deepEqual(credited(d, 'pmo', T('F')), months(3, 8, 'DEMO PMO SIX'), 'two sign-ins under one name: the EARLIER start, so no month is taken from somebody it could belong to');
  const note = noteOf(d, /counted for nobody/);
  assert.ok(note && /^Miezi 5 /.test(note) && / 5 team-month\(s\) with no PMO on record are counted for nobody/.test(note), 'three months of one team and two of another, and the tab says so: ' + note);
});

test('a start that is not known leaves the month where it fell, and the tab says how many months and whose', async () => {
  const d = await annual(fakeDb(startBook()));
  for (const [team, who, why] of [['B', 'TWO', 'no Staff ID on the sign-in'], ['C', 'THREE', 'no start date on the HR record'], ['D', 'FOUR', 'a Staff ID HR does not hold'],
    ['G', 'SEVEN', 'one of two sign-ins has no Staff ID']]) {
    assert.deepEqual(credited(d, 'pmo', T(team)), months(1, 8, 'DEMO PMO ' + who), why + ': every month is theirs, as before');
  }
  const note = noteOf(d, /have no known start date/);
  assert.ok(note, 'the tab says it');
  assert.ok(/^PMO 4 /.test(note) && / 4 PMO\(s\) have no known start date/.test(note), 'four people: ' + note);
  assert.ok(/: 28 team-month\(s\) with no PMO on record are counted as theirs/.test(note), 'seven finished months each (the month being lived is not a guess): ' + note);
  for (const who of ['TWO', 'THREE', 'FOUR', 'SEVEN']) assert.ok(note.includes('DEMO PMO ' + who), who + ' is named');
  for (const who of ['ONE', 'FIVE', 'SIX']) assert.ok(!note.includes('DEMO PMO ' + who), who + ' has a start date and is not named');
  // more than eight are counted, and eight are named
  const many = startBook();
  for (let i = 0; i < 9; i++) { many.teams.push({ ...many.teams[0], team: T('X' + i) }); many.loans.push({ ...many.loans[0], id: 'LX' + i, team: T('X' + i) }); many.access_codes.push(pmoCode('ZQ-X' + i, 'DEMO EXTRA ' + i, [T('X' + i)])); }
  const big = noteOf(await annual(fakeDb(many)), /have no known start date/);
  assert.ok(/ 13 PMO\(s\) have no known start date/.test(big) && / \+5\./.test(big), 'thirteen people, eight named and "+5": ' + big.slice(-160));
});

test('only the PMO\'s column is read by the start point: a manager\'s unrecorded months fall to today\'s holder, as before', async () => {
  const d = await annual(fakeDb(startBook()));
  // the manager's sign-in carries a Staff ID and HR says June: every month of every team is still the manager's
  for (const n of ['A', 'B', 'G']) assert.deepEqual(credited(d, 'manager', T(n)), months(1, 8, 'DEMO MANAGER ONE'));
  assert.deepEqual(credited(d, 'gmo', T('A')), months(1, 8, 'DEMO GMO ONE'));
  assert.ok(!(d.notes || []).some(n => n.includes('DEMO MANAGER ONE')), 'and no note is about them');
});

/* ------------------------------------------------------------------------------------------------ the record, and who is next on it */
function recordBook() {
  const row = (team, name, from, to) => ({ team, role: 'collection', name, from_date: from, to_date: to });
  return book({
    teams: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map(n => ({ team: T(n), manager: 'DEMO MANAGER ONE' })),
    codes: [
      pmoCode('ZQ-21', 'DEMO PMO TWO', [T('A'), T('C')], 'DPM/002/2026'),      // holds A and C today; started in 2024
      pmoCode('ZQ-22', 'QUARTZ DEMO PMO', [T('E')], 'DPM/022/2026'),           // the sheets call this one QUARTZ; started 10 February
      pmoCode('ZQ-23', 'DEMO PMO THREE', [T('B')], 'DPM/023/2026'),            // HR says June, and the sheets name them in January
      pmoCode('ZQ-24', 'ONYX DEMO A', [T('F')], 'DPM/024/2026'),               // two people on the board the sheets' ONYX could be
      pmoCode('ZQ-25', 'ONYX DEMO B', [T('D')], 'DPM/025/2026'),
      pmoCode('ZQ-26', 'JASPER DEMO A', [], 'DPM/026/2026'),                   // two sign-ins the sheets' JASPER could be, one of them with no team this year
      pmoCode('ZQ-27', 'JASPER DEMO B', [T('G')], 'DPM/027/2026'),
      pmoCode('ZQ-28', 'OPAL DEMO PMO', [], 'DPM/028/2026'),                   // the sheets' OPAL: a sign-in with no team today, started 10 February
    ],
    staff: [{ id: 'DPM/002/2026', name: 'DEMO PMO TWO', reg_date: '2024-01-15' }, { id: 'DPM/022/2026', name: 'QUARTZ DEMO PMO', reg_date: '2026-02-10' },
      { id: 'DPM/023/2026', name: 'DEMO PMO THREE', reg_date: '2026-06-01' }, { id: 'DPM/024/2026', name: 'ONYX DEMO A', reg_date: '2026-03-15' },
      { id: 'DPM/025/2026', name: 'ONYX DEMO B', reg_date: '2026-07-20' }, { id: 'DPM/026/2026', name: 'JASPER DEMO A', reg_date: '2025-01-01' },
      { id: 'DPM/027/2026', name: 'JASPER DEMO B', reg_date: '2026-07-20' }, { id: 'DPM/028/2026', name: 'OPAL DEMO PMO', reg_date: '2026-02-10' }],
    holders: [
      row(T('A'), 'QUARTZ', '2026-03-01', '2026-05-31'),             // the sheets: QUARTZ in March, April and May; January, February, June and July are blank
      row(T('B'), 'DEMO PMO THREE', '2026-01-01', '2026-02-28'),     // on record in January and February, whatever HR says
      row(T('C'), '', '2026-04-01', '2026-04-30'),                   // the sheet says NOBODY in April
      row(T('D'), 'ONYX', '2026-03-01', '2026-03-31'),
      row(T('G'), 'JASPER', '2026-03-01', '2026-03-31'),
      row(T('H'), 'OPAL', '2026-03-01', '2026-07-31'),               // a team with no PMO today, held by OPAL from March to July
    ],
  });
}

test('a month nothing is on record for goes to the PMO next on record for the team, back to their HR start and never before it', async () => {
  const d = await annual(fakeDb(recordBook()));
  // T(A): January is before QUARTZ started (10 February); February is theirs by the start point; March to May are on record; June and July have nobody later on record: today's holder
  const a = credited(d, 'pmo', T('A'));
  assert.equal(a[ym(1)], undefined, 'January is nobody\'s: it ended before the next PMO on record had started');
  for (const m of [2, 3, 4, 5]) assert.equal(a[ym(m)], 'QUARTZ DEMO PMO', ym(m) + ': the one sign-in the sheets\' QUARTZ can be, under the name its code spells out');
  for (const m of [6, 7, 8]) assert.equal(a[ym(m)], 'DEMO PMO TWO', ym(m) + ': nothing later is on record, so today\'s holder, as before');
  // the same person holds T(E) today: one row on the board, not two
  const rows = d.leaders.roles.find(r => r.role === 'pmo').rows;
  assert.equal(rows.filter(r => /QUARTZ/.test(r.name)).length, 1);
  assert.deepEqual(credited(d, 'pmo', T('E')), months(2, 8, 'QUARTZ DEMO PMO'), 'and on their own team with nothing on record: from February, the month they started');
});

test('what the record holds stands whatever HR says, and a recorded nobody is nobody', async () => {
  const d = await annual(fakeDb(recordBook()));
  // T(B): on record in January and February though HR says June; March to May fall to today's holder (the same person), who had not started: nobody
  assert.deepEqual(credited(d, 'pmo', T('B')), { ...months(1, 2, 'DEMO PMO THREE'), ...months(6, 8, 'DEMO PMO THREE') });
  // T(C): the next thing on record after January to March is that NOBODY held it in April: nobody; after April nothing is on record: today's holder
  assert.deepEqual(credited(d, 'pmo', T('C')), months(5, 8, 'DEMO PMO TWO'));
});

test('a short name on the record is the person the board says it is, and the start asked is theirs; two people it could be, and nothing is chosen', async () => {
  const d = await annual(fakeDb(recordBook()));
  const rows = d.leaders.roles.find(r => r.role === 'pmo').rows.map(r => r.name);
  // T(D): the sheets say ONYX in March, and two PMOs on this year's board could be ONYX: the board keeps ONYX as a name of its own (the rule it always had),
  // and the start of a name that could be two people is not known: January and February stay with ONYX, and the tab says so
  assert.ok(rows.includes('ONYX') && rows.includes('ONYX DEMO A') && rows.includes('ONYX DEMO B'));
  const dd = credited(d, 'pmo', T('D'));
  for (const m of [1, 2, 3]) assert.equal(dd[ym(m)], 'ONYX', ym(m));
  // April to June: nothing later is on record, so today's holder, who started on 20 July: nobody. July and August are theirs.
  assert.deepEqual([4, 5, 6, 7, 8].map(m => dd[ym(m)]), [undefined, undefined, undefined, 'ONYX DEMO B', 'ONYX DEMO B']);
  const note = noteOf(d, /have no known start date/);
  assert.ok(note && / 1 PMO\(s\) have no known start date/.test(note) && /: 2 team-month\(s\)/.test(note) && /\u2014 ONYX\./.test(note), 'one name, two months: ' + note);
  // T(G): the sheets say JASPER in March, and only ONE PMO on this year's board can be JASPER (the other sign-in holds no team): the board credits that one,
  // so it is THEIR start that is asked (20 July), and January and February are nobody's. March is on record and stands.
  assert.ok(!rows.includes('JASPER') && rows.includes('JASPER DEMO B') && !rows.includes('JASPER DEMO A'));
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(m => credited(d, 'pmo', T('G'))[ym(m)]), [undefined, undefined, 'JASPER DEMO B', undefined, undefined, undefined, 'JASPER DEMO B', 'JASPER DEMO B']);
  // T(H): the sheets say OPAL from March to July; nobody on the board spells OPAL out, and exactly one sign-in can be OPAL: the start asked is that sign-in's
  // (10 February), so February is OPAL's and January is nobody's. The team has no PMO today: August is nobody's.
  assert.deepEqual(credited(d, 'pmo', T('H')), months(2, 7, 'OPAL'));
  assert.ok(!note.includes('OPAL') && !note.includes('JASPER'), 'and neither is said to have no start date');
});

/* ------------------------------------------------------------------------------------------------ a year that is over */
test('a year that is over is read the same way: the PMO next on record may be in the year after', async () => {
  const t = book({
    teams: [{ team: 'NORTH ONE' }, { team: 'NORTH TWO' }],
    codes: [pmoCode('ZQ-P1', P1, ['NORTH ONE'], 'DPM/001/2026'), pmoCode('ZQ-P2', P2, ['NORTH TWO'], 'DPM/002/2026'), pmoCode('ZQ-P3', 'DEMO PMO THREE', [], 'DPM/003/2026')],
    staff: [{ id: 'DPM/001/2026', name: P1, reg_date: '2024-05-01' }, { id: 'DPM/002/2026', name: P2, reg_date: '2026-02-01' }, { id: 'DPM/003/2026', name: 'DEMO PMO THREE', reg_date: '2023-01-01' }],
    years: [2025, 2026],
  });
  const db = fakeDb(t);
  await portalApi(db, ADMIN, 'saveTeam', { team: 'NORTH ONE', teamCode: 'ABCDEFG' }, at('2026-03-10T09:00:00Z'));
  // June 2026: NORTH ONE goes to a PMO who has been with the company since 2023
  await portalApi(db, ADMIN, 'saveAccessCode', { code: 'ZQ-P1', name: P1, role: 'PMO COLLECTION', teams: '' }, at('2026-06-15T09:00:00Z'));
  await portalApi(db, ADMIN, 'saveAccessCode', { code: 'ZQ-P3', name: 'DEMO PMO THREE', role: 'PMO COLLECTION', teams: 'NORTH ONE' }, at('2026-06-15T09:05:00Z'));
  const d = await annual(db, ADMIN, 2025);
  assert.equal(d.year, 2025);
  const all2025 = name => { const o = {}; for (let m = 1; m <= 12; m++) o['2025-' + String(m).padStart(2, '0')] = name; return o; };
  assert.deepEqual(credited(d, 'pmo', 'NORTH ONE'), all2025(P1), '2025 has nothing on record: it goes to the first PMO on record after it (March 2026), not to whoever holds the team today');
  assert.deepEqual(credited(d, 'pmo', 'NORTH TWO'), {}, 'and a PMO who started in February 2026 is given no month of 2025');
});

/* ------------------------------------------------------------------------------------------------ never a failure */
test('a database with no Staff ID column, or with HR unreadable, still answers: the months fall as before and the tab says what was not read', async () => {
  const plain = await annual(fakeDb(startBook()));
  // (1) the Staff ID column is not there yet (db/RUN-ME-114 not run)
  const d1 = await annual(fakeDb(startBook(), { missingColumns: { access_codes: ['staff_id'] } }));
  assert.equal(d1.teams.length, plain.teams.length);
  assert.deepEqual(credited(d1, 'pmo', T('A')), months(1, 8, 'DEMO PMO ONE'), 'every unrecorded month to today\'s holder, as it always was');
  const n1 = noteOf(d1, /start dates were not read/);
  assert.ok(n1 && n1.includes('db/RUN-ME-114-access-codes-staff-id.sql') && / 49 team-month\(s\)/.test(n1), 'the file is named, with what was counted without it (seven teams, seven finished months): ' + n1);
  assert.equal(noteOf(d1, /have no known start date|counted for nobody/), null, 'and it claims nothing about anybody\'s start');
  // (2) HR's table cannot be read just now
  const db0 = fakeDb(startBook());
  const failing = { from: n => { if (n === 'staff_registry') throw new Error('upstream timed out'); return db0.from(n); }, rpc: (n, a) => db0.rpc(n, a), _dump: n => db0._dump(n) };
  const d2 = await annual(failing);
  assert.deepEqual(credited(d2, 'pmo', T('A')), months(1, 8, 'DEMO PMO ONE'));
  const n2 = noteOf(d2, /could not be read just now/);
  assert.ok(n2 && / 49 team-month\(s\)/.test(n2) && !n2.includes('RUN-ME'), 'said as a read that failed, not as a missing file: ' + n2);
  // (3) no history table at all: the start point still holds
  const d3 = await annual(fakeDb(startBook(), { missingTables: ['team_holders'] }));
  assert.deepEqual(credited(d3, 'pmo', T('A')), months(4, 8, 'DEMO PMO ONE'));
  assert.ok(noteOf(d3, /RUN-ME-050/), 'and the tab still names the history\'s own file');
});

/* ------------------------------------------------------------------------------------------------ a code limited to teams */
test('a code limited to teams is told of its own teams\' PMOs only', async () => {
  const LIMITED = { code: 'ZQ-L1', name: 'DEMO GMO ONE', role: 'GMO', teams: [T('A'), T('B')], tabs: ['annual'] };
  const t = startBook();
  const d = await annual(fakeDb(t), LIMITED), full = await annual(fakeDb(startBook()));
  assert.deepEqual(d.teams.map(x => x.team).sort(), [T('A'), T('B')]);
  for (const team of [T('A'), T('B')]) {
    assert.deepEqual(credited(d, 'pmo', team), credited(full, 'pmo', team), team + ': the same months as the company\'s own reading');
    assert.deepEqual(d.teams.find(x => x.team === team).hm, full.teams.find(x => x.team === team).hm, 'and the same month sheet');
  }
  const unk = noteOf(d, /have no known start date/), pre = noteOf(d, /counted for nobody/);
  assert.ok(/ 1 PMO\(s\) have no known start date/.test(unk) && /: 7 team-month\(s\)/.test(unk) && unk.includes('DEMO PMO TWO'), unk);
  assert.ok(/ 3 team-month\(s\) with no PMO on record are counted for nobody/.test(pre), pre);
  const text = JSON.stringify(d);
  for (const who of ['THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN']) assert.ok(!text.includes('DEMO PMO ' + who), 'DEMO PMO ' + who + ' holds none of this code\'s teams and is nowhere in its answer');
  for (const id of t.staff_registry.map(s => s.id)) assert.ok(!text.includes(id), 'and no Staff ID is in an answer: ' + id);
});

/* ------------------------------------------------------------------------------------------------ what it costs */
function recording(tables, opts) {
  const db0 = fakeDb(tables, opts), asked = [];
  const wrap = (q, entry) => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { entry.rows = r && Array.isArray(r.data) ? r.data : []; entry.done = true; return res(r); }, rej);
    const v = o[p];
    if (typeof v !== 'function') return v;
    return (...x) => {
      if (p === 'select') entry.select = String(x[0]);
      if (p === 'in') { entry.in = [x[0], x[1]]; entry.ins.push([x[0], [...x[1]]]); }
      if (p === 'gt') entry.gt = [x[0], x[1]];
      const out = v.apply(o, x); return out === o ? wrap(o, entry) : out;
    };
  } });
  const from = n => { const entry = { table: n, select: null, in: null, ins: [], gt: null, rows: [], done: false }; asked.push(entry); return wrap(db0.from(n), entry); };
  return { db: { from, rpc: (n, x) => db0.rpc(n, x), _dump: n => db0._dump(n) }, asked };
}

test('what the start point costs: one read of the sign-ins\' names, roles and Staff IDs (never the code), and one of HR\'s start dates for those IDs only', async () => {
  const r = recording(startBook());
  await annual(r.db);
  const done = r.asked.filter(e => e.done);
  const mine = done.filter(e => e.table === 'access_codes' && /staff_id/.test(e.select || ''));
  assert.equal(mine.length, 1, 'one read of the sign-ins for the start points');
  assert.equal(mine[0].select, 'name, role, staff_id');
  for (const row of mine[0].rows) assert.deepEqual(Object.keys(row).sort(), ['name', 'role', 'staff_id'], 'a sign-in code is not read by it');
  const hr = done.filter(e => e.table === 'staff_registry');
  assert.equal(hr.length, 1, 'one read of HR');
  assert.equal(hr[0].select, 'id, reg_date', 'two columns: who, and the day they started');
  assert.deepEqual([hr[0].in[0], [...hr[0].in[1]].sort()], ['id', ['DPM/001/2026', 'DPM/003/2026', 'DPM/004/2026', 'DPM/005/2026', 'DPM/006/2026', 'DPM/007/2026', 'DPM/016/2026']],
    'asked for the PMO sign-ins\' own Staff IDs and nobody else\'s: not the manager\'s');
  assert.ok(hr[0].rows.every(row => Object.keys(row).sort().join() === 'id,reg_date'));
  // no PMO sign-in carries a Staff ID: HR is not asked at all
  const bare = startBook(); bare.access_codes = bare.access_codes.map(c => ({ ...c, staff_id: null }));
  const r2 = recording(bare);
  await annual(r2.db);
  assert.equal(r2.asked.filter(e => e.done && e.table === 'staff_registry').length, 0);
  // the running year does not look ahead, a year that is over does, once, for the PMO's column alone
  assert.equal(done.filter(e => e.table === 'team_holders').length, 1, 'the running year reads the history once');
  const r3 = recording(startBook());
  await annual(r3.db, ADMIN, 2025);
  const hist = r3.asked.filter(e => e.done && e.table === 'team_holders');
  assert.equal(hist.length, 2, 'a year that is over: the year\'s own stretches, and one look ahead');
  assert.deepEqual(hist.map(e => e.in && e.in[0] === 'role' ? e.in[1] : null).filter(Boolean), [['collection']]);
});

/* ------------------------------------------------------------------------------------------------ the look ahead of a year that is over */
/* Two teams, each with a PMO whose seat went on record in March 2026; 2025 has nothing on record. */
function overBook() {
  return book({
    teams: [{ team: 'NORTH ONE' }, { team: 'NORTH TWO' }],
    codes: [pmoCode('ZQ-P1', P1, ['NORTH ONE'], 'DPM/001/2026'), pmoCode('ZQ-P2', P2, ['NORTH TWO'], 'DPM/002/2026')],
    staff: [{ id: 'DPM/001/2026', name: P1, reg_date: '2024-05-01' }, { id: 'DPM/002/2026', name: P2, reg_date: '2024-06-01' }],
    years: [2025, 2026],
  });
}
const all2025 = name => { const o = {}; for (let m = 1; m <= 12; m++) o['2025-' + String(m).padStart(2, '0')] = name; return o; };

test('the look ahead of a year that is over is asked of the database for the code\'s own teams only, as the year\'s own history is', async () => {
  const r = recording(overBook());
  await portalApi(r.db, ADMIN, 'saveTeam', { team: 'NORTH ONE', teamCode: 'ABCDEFG' }, at('2026-03-10T09:00:00Z'));
  const LIMITED = { code: 'ZQ-L1', name: 'DEMO GMO ONE', role: 'GMO', teams: ['NORTH ONE'], tabs: ['annual'] };
  const before = r.asked.length;
  const d = await annual(r.db, LIMITED, 2025);
  const hist = r.asked.slice(before).filter(e => e.done && e.table === 'team_holders');
  assert.equal(hist.length, 2, 'the year\'s own stretches, and one look ahead');
  const ahead = hist.filter(e => e.gt);
  assert.equal(ahead.length, 1);
  assert.deepEqual(ahead[0].gt, ['from_date', '2025-12-31'], 'what begins after the year');
  assert.deepEqual(ahead[0].ins.find(i => i[0] === 'role'), ['role', ['collection']], 'of the PMO\'s column alone');
  for (const e of hist) {
    const byTeam = e.ins.find(i => i[0] === 'team');
    assert.ok(byTeam, 'scoped to the code\'s teams AT THE DATABASE: a filter applied after the rows arrive is a download');
    assert.deepEqual([...new Set(byTeam[1].map(x => String(x).trim().toUpperCase()))], ['NORTH ONE'], 'its own team, however it is spelt, and no other');
    assert.ok(e.rows.every(row => row.team === 'NORTH ONE'), 'and no other team\'s stretch comes back');
  }
  assert.ok(ahead[0].rows.length >= 1 && ahead[0].rows.some(row => row.name === P1), 'the look ahead did bring this team\'s PMO back (so the test is not passing on nothing)');
  assert.deepEqual(credited(d, 'pmo', 'NORTH ONE'), all2025(P1), 'and the code reads its own team as the company reads it');
  assert.ok(!JSON.stringify(d).includes(P2), 'the other team\'s PMO is nowhere in its answer');
});

test('the look ahead fails as the year\'s own history fails: no table is no look ahead and the tab names the file; a read that fails is a report that fails, never a different answer', async () => {
  // (1) no history table at all: a year that is over still answers, every month to today's holder (who started in 2024), and the tab names the file
  const d1 = await annual(fakeDb(overBook(), { missingTables: ['team_holders'] }), ADMIN, 2025);
  assert.deepEqual(credited(d1, 'pmo', 'NORTH ONE'), all2025(P1));
  assert.ok(noteOf(d1, /RUN-ME-050/), 'the history\'s own file is named');
  // (2) the table is there and the look ahead cannot be read just now: the report is not made (the page says it could not load, and the next open reads it)
  const db0 = fakeDb(overBook());
  await portalApi(db0, ADMIN, 'saveTeam', { team: 'NORTH ONE', teamCode: 'ABCDEFG' }, at('2026-03-10T09:00:00Z'));
  await portalApi(db0, ADMIN, 'saveAccessCode', { code: 'ZQ-P1', name: P1, role: 'PMO COLLECTION', teams: '' }, at('2026-06-15T09:00:00Z'));
  await portalApi(db0, ADMIN, 'saveAccessCode', { code: 'ZQ-P2', name: P2, role: 'PMO COLLECTION', teams: 'NORTH TWO, NORTH ONE' }, at('2026-06-15T09:05:00Z'));
  const good = await annual(db0, ADMIN, 2025);
  assert.deepEqual(credited(good, 'pmo', 'NORTH ONE'), all2025(P1), 'read whole: 2025 is the first PMO on record after it, not today\'s');
  const failing = { rpc: (n, a) => db0.rpc(n, a), _dump: n => db0._dump(n), from: n => {
    const q = db0.from(n);
    if (n !== 'team_holders') return q;
    const wrap = o => new Proxy(o, { get(t, p) {
      if (p === 'gt') return () => { throw new Error('upstream timed out'); };
      const v = t[p];
      return typeof v !== 'function' ? v : (...x) => { const out = v.apply(t, x); return out === t ? wrap(t) : out; };
    } });
    return wrap(q);
  } };
  await assert.rejects(() => annual(failing, ADMIN, 2025), /upstream timed out/, 'with the look ahead unreadable 2025 would go to today\'s holder: a wrong answer is never given in place of the right one');
  const d3 = await annual(failing, ADMIN, 2026);
  assert.equal(d3.year, 2026, 'the running year makes no look ahead and is not touched by it');
});

/* ------------------------------------------------------------------------------------------------ the month's own sheet */
const rd = p => fs.readFileSync(fileURLToPath(new URL('../' + p, import.meta.url)), 'utf8');
const AN = rd('public/mod/annual.js');
const cut = (src, a, b, what) => { const i = src.indexOf(a), j = src.indexOf(b, i + 1); assert.ok(i >= 0 && j > i, what + ' is found'); return src.slice(i, j); };
const PAGE = new Function(cut(AN, 'var AN_LEADER_COLS', 'var AN_METRICS', 'the sheet\'s leader columns') + '\n' + cut(AN, 'function anMonthRows_(', 'function anMonthOf_(', 'the month sheet\'s rows')
  + '\nreturn { rows: anMonthRows_, cols: AN_LEADER_COLS };')();
/* The role a column of the sheet is, on the Leaders report (the place is a place, not a leader). */
const SHEET_ROLES = PAGE.cols.map(p => p[0]).filter(k => k !== 'region');

test('a month\'s own sheet names the leaders OF THAT MONTH: the page prints what the server says of the month, and today\'s name only where it is the same', async () => {
  const { db } = await moved();
  const d = await annual(db);
  const row = (m, team) => PAGE.rows(d, ym(m)).find(r => r.team === team);
  assert.equal(d.teams.find(t => t.team === 'NORTH ONE').pmo, P2, 'the team\'s row carries today\'s PMO');
  assert.equal(row(3, 'NORTH ONE').pmo, P1, 'March\'s sheet names the PMO of March (it printed today\'s before)');
  assert.equal(row(7, 'NORTH ONE').pmo, P2, 'July\'s names July\'s');
  assert.equal(row(1, 'NORTH ONE').pmo, null, 'a month nobody is credited with names nobody');
  assert.equal(row(4, 'SOUTH ONE').pmo, null, 'and so does a month the record says the seat was empty');
  assert.equal(row(8, 'SOUTH ONE').pmo, P1, 'the month being lived is today\'s holder');
  assert.equal(row(3, 'NORTH ONE').manager, 'DEMO MANAGER ONE', 'a leader who did not change is the row\'s own name');
  assert.equal(row(3, 'NORTH ONE').sales, d.teams.find(t => t.team === 'NORTH ONE').m[ym(3)].sales, 'beside the month\'s own figures');
  // the server sends only what differs from the row's own name, and never the month being lived
  assert.deepEqual(d.teams.find(t => t.team === 'NORTH ONE').hm, { [ym(1)]: { pmo: null }, ...Object.fromEntries([2, 3, 4, 5].map(m => [ym(m), { pmo: P1 }])) });
  assert.equal(d.teams.find(t => t.team === 'NORTH TWO').hm, undefined, 'a team where nobody moved carries nothing');
  // an answer from before this change (no such field) draws as it always did
  const old = JSON.parse(JSON.stringify(d)); for (const t of old.teams) delete t.hm;
  assert.equal(PAGE.rows(old, ym(3)).find(r => r.team === 'NORTH ONE').pmo, P2);
  // and the page says what the columns are
  assert.ok(AN.includes('viongozi wa mwezi huo / the leaders of that month'));
});

test('the month sheets and the Leaders report never disagree: every leader column of every team and month is the one the report credits', async () => {
  let checked = 0, differs = 0;
  for (const d of [await annual((await moved()).db), await annual(fakeDb(startBook())), await annual(fakeDb(recordBook()))]) {
    for (let m = 1; m <= 8; m++) for (const r of PAGE.rows(d, ym(m))) for (const role of SHEET_ROLES) {
      const board = credited(d, role, r.team)[ym(m)] || null, sheet = r[role] || null;
      // the sheet prints a row's own spelling of today's holder; the report may spell the same person out in full
      const same = board === sheet || (board && sheet && board.split(' ').includes(sheet));
      assert.ok(same, r.team + ' ' + ym(m) + ' ' + role + ': the sheet says ' + sheet + ', the report credits ' + board);
      checked++; if (sheet !== (d.teams.find(t => t.team === r.team)[role] || null)) differs++;
    }
  }
  assert.ok(checked >= 900 && differs >= 40, 'a real sweep, with months that are not today\'s: ' + checked + ' cells, ' + differs + ' of them another holder\'s');
});

/* ------------------------------------------------------------------------------------------------ the helper is taught (the standing order of 1 Dec) */
const K = await import('../api/_lib/claudian-cards.js');
const HELP = K.CARDS.find(c => c.id === 'reports-annual-by-month');
const GM = { source: 'portal', allTabs: false, tabs: ['annual'], leader: false };
const ALL_TABS = { source: 'portal', allTabs: true, tabs: [], leader: false };
const OTHER_SCREEN = { source: 'portal', allTabs: false, tabs: ['dashboard'], leader: false };
const PHONE = { source: 'call', allTabs: false, tabs: [], leader: true };
const picked = (who, q) => K.pickCards(who, q).map(c => c.id);

test('the helper is taught: its card says what a month\'s sheet names, when a PMO\'s months begin and what the deck lists, and each sentence is the code\'s own behaviour', async () => {
  assert.ok(HELP, 'the card exists');
  assert.ok(HELP.text.length <= K.MAX_CARD_CHARS, 'inside the ceiling: ' + HELP.text.length);
  for (const part of [
    /a month's sheet names that month's leaders, not today's\./,
    /A PMO's change of team counts from the day their sign-in changes; earlier months never move\./,
    /A month with no PMO on record goes to the PMO next on record, never before their HR start date;/,
    /the tab says how many went to nobody\./,
    /The deck ranks every team, GMO, OPM, manager, PMO\./,
  ]) assert.ok(part.test(HELP.text), 'says ' + part);
  assert.deepEqual(HELP.tabs, ['annual'], 'for the holders of Annual Rep, and nobody else');
  assert.equal(HELP.where, 'web');
  // held to the code: the role the start point reads is the PMO's column and no other; the tab's note uses the card's own words; the page prints the month's own names
  assert.deepEqual(START_POINT_ROLES, ['collection'], 'the card says PMO because the rule reads the PMO\'s column only');
  const d = await annual(fakeDb(startBook()));
  assert.ok(noteOf(d, /with no PMO on record are counted for nobody/), 'the tab\'s own words for "went to nobody"');
  assert.ok(/a PMO is not given a month before their HR start date/.test(d.rule), 'and the rule under the boards says the same: ' + d.rule);
  assert.ok(AN.includes('the leaders of that month') && /has\.call\(then, p\[0\]\) \? then\[p\[0\]\] : t\[p\[0\]\]/.test(AN), 'the sheet prints the month\'s own holder where the server sends one');
  const DECK = rd('public/deck/annual-ppt.js');
  for (const call of ["'team', 'teams',", "leaderList(M.gmo, 'GMO', 'GMOs')", "leaderList(M.opm, 'OPM', 'OPMs')", "leaderList(M.manager, 'manager', 'managers')", "leaderList(M.pmo, 'PMO', 'PMOs',"]) assert.ok(DECK.includes(call), 'the deck lists every one of them: ' + call);
  assert.ok(/var per = 15, pages = Math\.ceil\(rows\.length \/ per\)/.test(DECK) && /rows\.slice\(p \* per, \(p \+ 1\) \* per\)/.test(DECK), 'the whole list, fifteen to a slide: nobody is cut off it');
  // nothing in a card is a person's or the company's
  assert.ok(!/\d{4,}/.test(HELP.text) && !/TZS/i.test(HELP.text));
});

test('the helper\'s card is found by the way people ask, by the holders of Annual Rep and by nobody else', () => {
  const asked = [
    'why does the January sheet of the annual report show no PMO for a team',
    'who led the team in March on the annual report',
    'the annual report still shows the old PMO for June why',
    'from which month is a new PMO counted on annual rep',
    'what is the HR start date used for on the annual report',
    'what does counted for nobody mean on annual rep',
    'does the annual deck have slides for managers and PMOs',
    'I changed a PMO to another team, do the earlier months move to the new one',
    'kwa nini mwezi wa kwanza hauna PMO kwenye annual rep',
    'PMO mpya anaanza kuhesabiwa mwezi gani kwenye ripoti ya mwaka',
    'nani aliongoza timu mwezi wa tatu kwenye annual',
    'nikibadilisha PMO wa timu miezi ya nyuma inabadilika',
    'tarehe ya kuanza ya PMO inatumikaje kwenye annual rep',
    'annual rep inaonyesha viongozi wa mwezi husika au wa leo',
  ];
  for (const q of asked) {
    assert.ok(picked(GM, q).includes(HELP.id), 'a holder of Annual Rep asking "' + q + '" is sent the card: ' + picked(GM, q).join());
    assert.ok(picked(ALL_TABS, q).includes(HELP.id), 'so is an admin: ' + picked(ALL_TABS, q).join());
    // privacy as mechanism: a person who does not hold the screen, and a phone, are never sent it
    assert.ok(!picked(OTHER_SCREEN, q).includes(HELP.id), 'a person with another screen is not sent it: "' + q + '"');
    assert.ok(!picked(PHONE, q).includes(HELP.id), 'a phone is not sent it: "' + q + '"');
  }
  // a key is a trigger, and a key two cards share weighs less for BOTH: every key here is this card's alone (the first draft shared "no_pmo" with the vacant-seat card and took that
  // card away from one of its own questions; the compare tool showed it and the key was taken out)
  const shared = HELP.keys.filter(k => K.CARDS.some(c => c.id !== HELP.id && c.keys.includes(k)));
  assert.deepEqual(shared, [], 'no key of this card is another card\'s');
  assert.ok(HELP.keys.every(k => k.includes('_')), 'and every key is a phrase: no single word brings it');
  assert.ok(!picked(GM, 'a team with no PMO').includes(HELP.id), 'the bare words "no PMO" are the vacant-seat card\'s, not this one\'s');
  // questions that are other cards' do not bring it
  for (const q of ['how do I export the annual deck', 'where do the annual figures come from', 'how is General % worked out on annual rep', 'ninaombaje likizo', 'what is PAR'])
    assert.ok(!picked(ALL_TABS, q).includes(HELP.id), 'not brought by: "' + q + '": ' + picked(ALL_TABS, q).join());
});
