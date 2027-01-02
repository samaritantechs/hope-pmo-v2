/* WHO SEES WHOSE LINE ON THE PHONE'S RIPOTI (handbook Part 272).

     "(23) Ripoti visibility hierarchy by role, settings-configurable (manager: self+FOs; GMO: self+managers+FOs+bike; no cross-level visibility without an
      explicit grant)."                                                                                          -- the owner, 12 Dec 2026

   What is held here, through the REAL door of the phone (callApi 'api_callReport') over a made-up book of one company:
     - the rule as text (api/_lib/ripoti-view.js): the owner's two lists are what an empty row means, what is typed replaces them role by role, `all` is the grant, a dash
       switches the rule off, a part that cannot be read is handed back and never obeyed;
     - a Manager sees themselves and the Officers; a GMO sees themselves, the Managers, the Officers and Bike; a level nobody gave a rule to (the OPM) sees what it saw;
     - a line a viewer is not given is in NONE of the answer: not the list, the team table, the days, the categories, the outcomes, the totals, the role picker, the team's
       manager cell, nor the words of the answer at all, and what is left adds up to its own totals;
     - the company's role averages (what makes a role red) are never worked out from the part a viewer is given;
     - an administrator (anyone who can open Settings) is never limited, a lost phone's line is not a level and stays, and the portal's Call Reports tab is not this screen;
     - what it costs /api/call: ONE small read of one settings row, only by a leader's tap on Ripoti, kept a minute, shared, waited for 1.5 seconds, and the owner's two
       lists (the stricter side) when it cannot be had; and the Settings row refuses what it cannot read, and is felt by the next report;
     - the helper's own view of the same report follows the same allowance (it must not name a person the phone does not show).
   Every name and number below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { CALL_REPORT_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const C = await import('../api/_lib/call-core.js');
const V = await import('../api/_lib/ripoti-view.js');
const D = await import('../api/_lib/claudian-data.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { LOST_ROLE, LOST_MARK } = await import('../api/_lib/lost-phone.js');
const { callApi, pnorm, h36 } = C;

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ------------------------------------------------------------------ the book ---------------------------------------------------------------- */
const NOW = Date.parse('2026-07-24T09:00:00Z');
const FROM = '2026-07-20', TO = '2026-07-24', DAY = '2026-07-22';
const P = n => pnorm(n), U = n => 'U' + h36(P(n));
const reg = (phone, name, team, o = {}) => ({ user_id: U(phone), phone: P(phone), name, team, role: 'OFFICER', is_leader: false, active: true, staff_id: null, registered_at: '2026-06-01T08:00:00Z', device_id: 'd' + phone, ...o });
const lead = (phone, name, team, role, o = {}) => reg(phone, name, team, { role, is_leader: true, ...o });
let seq = 0;
const logs = (phone, team, got, missed = 0) => {
  const out = [], one = (dur, outcome) => out.push({ id: 'k' + (++seq), user_id: U(phone), officer: 'AS SYNCED', team, call_date: DAY, duration: dur, portfolio: true, category: 'EXPECTED', outcome, ref: 'R' + seq, phone: '0700' + String(100000 + seq) });
  for (let i = 0; i < got; i++) one(60, 'CONNECTED');
  for (let i = 0; i < missed; i++) one(0, 'MISSED');
  return out;
};
const LOST = 'MTU WA KWANZA' + LOST_MARK;
/* [registration, calls that day]. Roles on the registrations are the loose words a phone really carries (MANAGEMENT, "Manager - Bukoba", "GMO KAGERA"): the report reads a
   person's level from Teams & Staff by name first, and from the registration's role when no team names them. */
const PEOPLE = [
  [reg('0711000101', 'OFISA A1', 'KONGOWE'), 10], [reg('0711000102', 'OFISA A2', 'MBAGALA'), 6], [reg('0711000103', 'OFISA A3', 'KONGOWE'), 3], [reg('0711000104', 'OFISA A4', 'TEMEKE'), 8],
  [lead('0711000201', 'MENEJA M1', 'KONGOWE', 'MANAGEMENT'), 4], [lead('0711000202', 'MENEJA M2', 'MBAGALA', 'MANAGEMENT'), 7], [lead('0711000203', 'MENEJA M3', 'TEMEKE', 'MANAGEMENT'), 2],
  [lead('0711000209', 'MENEJA M9', 'KONGOWE', 'Manager - Bukoba'), 5],
  [lead('0711000301', 'GMO G1', 'KONGOWE', 'MANAGEMENT'), 9], [lead('0711000302', 'GMO G2', 'TEMEKE', 'MANAGEMENT'), 3], [lead('0711000303', 'GMO G3', 'MBAGALA', 'GMO KAGERA'), 6],
  [lead('0711000401', 'OPM P1', 'KONGOWE', 'MANAGEMENT'), 5], [lead('0711000402', 'CREDIT C1', 'KONGOWE', 'MANAGEMENT'), 4], [lead('0711000403', 'REC R1', 'KONGOWE', 'MANAGEMENT'), 2],
  [lead('0711000404', 'EXP E1', 'KONGOWE', 'MANAGEMENT'), 1], [lead('0711000405', 'BIKE B1', 'KONGOWE', 'MANAGEMENT'), 6],
  [reg('0711000901', LOST, 'KONGOWE', { role: LOST_ROLE }), 1],
  // two managers who are not named on any team of Teams & Staff: one holds Settings (an administrator), one holds every team
  [lead('0711000801', 'MENEJA MA', 'KONGOWE', 'Manager'), 1], [lead('0711000802', 'MENEJA MZ', 'KONGOWE', 'Manager'), 3],
];
const DEV = { M1: 'd0711000201', G1: 'd0711000301', OPM: 'd0711000401', MA: 'd0711000801', MZ: 'd0711000802', A1: 'd0711000101' };
const NAMED = { M1: 'MENEJA M1', G1: 'GMO G1', OPM: 'OPM P1', MA: 'MENEJA MA', MZ: 'MENEJA MZ' };
const KONGOWE_ALL = ['BIKE B1', 'CREDIT C1', 'EXP E1', 'GMO G1', 'MENEJA M1', 'MENEJA M9', 'MENEJA MA', 'MENEJA MZ', LOST, 'OFISA A1', 'OFISA A3', 'OPM P1', 'REC R1'];
function book({ settings = [], tweak } = {}) {
  const b = {
    teams: [
      { team: 'KONGOWE', opm: 'OPM P1', recovery: 'REC R1', gmo: 'GMO G1', manager: 'MENEJA M1', credit: 'CREDIT C1', expected: 'EXP E1', bike: 'BIKE B1', team_code: 'KON123' },
      { team: 'MBAGALA', opm: null, recovery: null, gmo: 'GMO G1', manager: 'MENEJA M2', credit: null, expected: null, bike: null, team_code: 'MBA456' },
      { team: 'TEMEKE', opm: null, recovery: null, gmo: 'GMO G2', manager: 'MENEJA M3', credit: null, expected: null, bike: null, team_code: 'TEM789' },
    ],
    access_codes: [
      { code: 'M1X', name: 'MENEJA M1', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] },
      { code: 'G1X', name: 'GMO G1', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], tabs: [] },
      { code: 'P1X', name: 'OPM P1', role: 'OPM', teams: ['KONGOWE'], tabs: [] },
      { code: 'MAX', name: 'MENEJA MA', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['settings'] },
      { code: 'MZX', name: 'MENEJA MZ', role: 'MANAGER', teams: null, tabs: [] },
    ],
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, ...settings],
    call_users: PEOPLE.map(p => ({ ...p[0] })),
    call_logs: PEOPLE.flatMap(([r, got]) => logs(r.phone, r.team, got)),
    staff_registry: [],
  };
  if (tweak) tweak(b);
  return b;
}
const open = (o = {}) => fakeDb(book(o), { rpc: CALL_REPORT_RPC });
const rule = value => ({ settings: [{ key: V.RIPOTI_VIEW_KEY, value }] });
const OFF = rule('-');
const rep = (db, dev, args = [], at = NOW) => callApi(db, 'api_callReport', [dev, FROM, TO, ...args], at);
const names = d => d.users.map(u => u.name).sort();
const sum = (rows, k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
const flags = d => Object.fromEntries(d.users.map(u => [u.name + '|' + u.phone, !!u.reachLow]));
const nobody = (d, hidden, why) => { const blob = JSON.stringify(d); for (const n of hidden) assert.ok(!blob.includes(n), why + ': "' + n + '" is not in the answer at all'); };
/** What is left of a limited report adds up to its own totals, in every table of it. */
function addsUp(d, why) {
  for (const k of ['dials', 'calls', 'duration', 'otherDuration', 'portfolio', 'nonPortfolio', 'connected', 'pfCalls', 'pfDials']) assert.equal(d.totals[k], sum(d.users, k), why + ': totals.' + k + ' is the lines added up');
  assert.equal(sum(d.teams, 'calls'), d.totals.calls, why + ': the team table adds up to the totals');
  for (const t of d.teams) assert.equal(t.calls, sum(d.users.filter(u => u.team === t.team), 'calls'), why + ': team ' + t.team + ' is its own lines');
  assert.equal(sum(d.byDay, 'dials'), d.totals.dials, why + ': the days add up to the dials');
  assert.equal(sum(d.byCategory, 'dials'), d.totals.dials, why + ': the categories add up');
  assert.equal(sum(d.byOutcome, 'dials'), d.totals.dials, why + ': the outcomes add up');
  const named = new Set(d.users.map(u => u.name));
  for (const r of d.byDay) assert.ok(named.has(r.officer), why + ': a day names only a line that is in the list (' + r.officer + ')');
}
/** A database that counts how often the rule's row is asked for, and can be made to fail or be slow for that read alone. */
function watched(db) {
  const w = { ripoti: 0, tables: [], mode: null };
  const out = { ...db, from(name) {
    w.tables.push(name);
    const q = db.from(name);
    if (name !== 'settings') return q;
    const eq = q.eq.bind(q), one = q.maybeSingle.bind(q);
    let mine = false;
    q.eq = (k, v) => { if (k === 'key' && v === V.RIPOTI_VIEW_KEY) mine = true; return eq(k, v); };
    q.maybeSingle = () => {
      if (!mine) return one();
      w.ripoti++;
      if (w.mode === 'fail') return Promise.resolve({ data: null, error: { message: 'connection reset' } });
      if (w.mode === 'throw') return Promise.reject(new Error('boom'));
      if (w.mode && w.mode.slow) return new Promise(res => setTimeout(() => res(one()), w.mode.slow));
      return one();
    };
    return q;
  } };
  return Object.assign(out, { w });
}
/** console.warn kept for one test: what the report says when the row could not be read. */
function warns() { const got = [], old = console.warn; console.warn = (...a) => { got.push(a.join(' ')); }; return { got, done() { console.warn = old; }, mine: () => got.filter(s => /Ripoti visibility row/.test(s)) }; }

/* ============================================================== THE RULE, AS TEXT ============================================================== */
test('A LEVEL IS READ ONE WAY FOR THE PEOPLE ON THE LIST, THE PERSON LOOKING AND THE WORDS OF THE RULE: the report\'s own labels, an access code\'s loose role, the typed aliases', () => {
  const L = V.levelOf;
  assert.deepEqual(['Manager', 'MANAGER - Bukoba', 'manager.', 'Managers', 'meneja'].map(L), Array(5).fill('MANAGER'));
  assert.deepEqual(['GMO', 'GMO KAGERA', 'gmos'].map(L), Array(3).fill('GMO'));
  assert.deepEqual(['OPM', 'opms'].map(L), Array(2).fill('OPM'));
  assert.deepEqual(['Credit', 'Credit analyst'].map(L), Array(2).fill('CREDIT'));
  assert.deepEqual(['Recovery', 'PMO RECOVERY', 'Recovery Officer'].map(L), Array(3).fill('RECOVERY'), 'the recovery column and a recovery role are one level');
  assert.deepEqual(['Expected', 'Early collection'].map(L), Array(2).fill('EXPECTED'));
  assert.deepEqual(['Bike', 'BIKE LEADER'].map(L), Array(2).fill('BIKE'));
  assert.deepEqual(['Officer', 'Field Officer', 'FO', 'fos', 'loan officers', '', null, undefined, '  '].map(L), Array(9).fill('OFFICER'), 'blank is an Officer, as the report reads it');
  assert.equal(L('Management'), 'MANAGEMENT', 'a role the report only types is its own words');
  assert.equal(L('Pmo collection'), 'PMO COLLECTION');
  // the names a screen says, in the report\'s own order, the roles it only types last
  assert.deepEqual(V.levelLabels(new Set(['OFFICER', 'MANAGER', 'BIKE'])), ['Manager', 'Bike', 'Officer']);
  assert.deepEqual(V.levelLabels(new Set(['LEGAL', 'MANAGER'])), ['Manager', 'Legal']);
  assert.deepEqual(V.levelLabels(null), []);
});

test('THE OWNER\'S TWO LISTS ARE WHAT AN EMPTY ROW MEANS, WHAT IS TYPED REPLACES THEM ROLE BY ROLE AND ADDS THE OTHERS, ALL IS THE GRANT, A DASH SWITCHES IT OFF', () => {
  const see = (rules, who) => { const r = rules.rules.get(who); return r ? [...r.see].sort() : null; };
  assert.equal(V.RIPOTI_VIEW_DEFAULT, 'Manager: Officer; GMO: Manager, Officer, Bike', 'the owner\'s words, as the Settings screen says them');
  assert.equal(V.RIPOTI_VIEW_KEY, 'RIPOTI_VISIBILITY');
  for (const blank of ['', '   ', null, undefined]) {
    const d = V.viewRulesOf(blank);
    assert.equal(d.source, 'default'); assert.equal(d.off, false); assert.deepEqual(d.ignored, []);
    assert.deepEqual(see(d, 'MANAGER'), ['OFFICER'], 'a Manager sees the Officers');
    assert.deepEqual(see(d, 'GMO'), ['BIKE', 'MANAGER', 'OFFICER'], 'a GMO sees the Managers, the Officers and Bike');
    assert.equal(d.rules.size, 2, 'no rule is made up for any other level (the owner named two)');
  }
  const typed = V.viewRulesOf('Manager: Officer, Bike');
  assert.equal(typed.source, 'settings');
  assert.deepEqual(see(typed, 'MANAGER'), ['BIKE', 'OFFICER'], 'what is typed replaces the default of the role it names');
  assert.deepEqual(see(typed, 'GMO'), ['BIKE', 'MANAGER', 'OFFICER'], 'and the role it does not name keeps the default');
  assert.deepEqual(see(V.viewRulesOf('OPM: Manager, GMO'), 'OPM'), ['GMO', 'MANAGER'], 'a role the default does not name is added');
  assert.equal(V.viewRulesOf('OPM: Manager, GMO').rules.size, 3);
  // the ways a person writes it
  for (const text of ['Manager = Officer + Bike', 'Manager -> Officer & Bike', 'Manager \u2192 Officer and Bike', 'meneja: afisa na bike'.replace('afisa', 'officer'), 'MANAGER:officer,bike.', 'Manager: officer\nManager: bike', 'Manager: Officer; manager: Bike'])
    assert.deepEqual(see(V.viewRulesOf(text), 'MANAGER'), ['BIKE', 'OFFICER'], text);
  assert.deepEqual(see(V.viewRulesOf('GMO: FO, managers'), 'GMO'), ['MANAGER', 'OFFICER'], 'FO and managers are the levels they are');
  // the grant: the word all (and what people write for it) gives the role every level again
  for (const word of ['all', 'ALL', 'everyone', 'Every role', 'any', '*', 'wote', 'vyeo vyote']) {
    const r = V.viewRulesOf('Manager: ' + word);
    assert.equal(r.rules.get('MANAGER').all, true, word);
    assert.equal(V.allowOf(r, ['MANAGER']), null, word + ': no limit');
  }
  // yourself is always seen: the word is allowed and says nothing more
  for (const word of ['self', 'me', 'mimi', 'none', 'nobody', 'hakuna']) {
    const a = V.allowOf(V.viewRulesOf('Manager: ' + word), ['MANAGER']);
    assert.ok(a instanceof Set && a.size === 0, 'Manager: ' + word + ' sees themselves only');
  }
  // the dash, and what means it
  for (const off of ['-', '--', '\u2014', 'off', 'OFF', 'none', 'zima', 'hakuna', ' - ']) {
    const r = V.viewRulesOf(off);
    assert.equal(r.off, true, JSON.stringify(off)); assert.equal(r.source, 'off'); assert.equal(r.rules.size, 0);
    assert.equal(V.allowOf(r, ['MANAGER']), null, 'a rule switched off limits nobody');
    assert.deepEqual(V.viewRulesProblems(off), [], 'and is not a problem');
  }
});

test('A PART THAT CANNOT BE READ IS HANDED BACK AND NEVER OBEYED; THE DEFAULTS STAND; NOTHING THROWS', () => {
  const r = V.viewRulesOf('Manager Officer; : Officer; GMO:; OPM: , ; GMO: Officer');
  assert.deepEqual(r.ignored, ['Manager Officer', ': Officer', 'GMO:', 'OPM: ,'], 'the four unreadable parts, as typed');
  assert.equal(r.rules.get('GMO') && [...r.rules.get('GMO').see].join(), 'OFFICER', 'the readable part is obeyed');
  assert.equal([...r.rules.get('MANAGER').see].join(), 'OFFICER', 'the default of a role the typed text did not name stands');
  assert.ok(!r.rules.has('OPM'), 'an unreadable part makes no rule');
  assert.deepEqual(V.viewRulesProblems('Manager Officer; GMO: Officer'), ['Manager Officer']);
  assert.deepEqual(V.viewRulesProblems('Manager: Officer'), []);
  assert.deepEqual(V.viewRulesProblems(''), []); assert.deepEqual(V.viewRulesProblems('   '), []); assert.deepEqual(V.viewRulesProblems(null), []);
  for (const odd of [12345, {}, [], true, '\u0000', 'a:'.repeat(500)]) assert.doesNotThrow(() => V.viewRulesOf(odd), String(odd).slice(0, 12));
  assert.equal(V.viewRulesOf(12345).source, 'settings', 'a number typed in the row is text that cannot be read: the defaults hold');
  assert.deepEqual([...V.viewRulesOf(12345).rules.keys()].sort(), ['GMO', 'MANAGER']);
});

test('WHO MAY SEE WHAT: a role with no rule (or the word all) has no limit; a person who holds several positions sees what any of them is given; an empty list sees nobody else', () => {
  const d = V.viewRulesOf('');
  assert.deepEqual([...V.allowOf(d, ['MANAGER'])], ['OFFICER']);
  assert.deepEqual([...V.allowOf(d, ['GMO'])].sort(), ['BIKE', 'MANAGER', 'OFFICER']);
  assert.equal(V.allowOf(d, ['OPM']), null, 'the owner named two levels: no rule is made up for the others');
  assert.equal(V.allowOf(d, ['CREDIT']), null); assert.equal(V.allowOf(d, ['BIKE']), null); assert.equal(V.allowOf(d, []), null); assert.equal(V.allowOf(d, undefined), null);
  assert.deepEqual([...V.allowOf(d, ['MANAGER', 'GMO'])].sort(), ['BIKE', 'MANAGER', 'OFFICER'], 'a Manager who is also a GMO sees what either is given');
  assert.equal(V.allowOf(d, ['MANAGER', 'BIKE']), null, 'a person who also holds a level with no limit is not limited');
  assert.equal(V.allowOf(V.viewRulesOf('Manager: all'), ['MANAGER', 'GMO']), null, 'all among the positions is no limit');
  assert.equal(V.allowOf(null, ['MANAGER']), null); assert.equal(V.allowOf({}, ['MANAGER']), null);
  // the words of the screen: both languages, never a person or a figure
  const note = V.viewNoteOf(new Set(['MANAGER', 'OFFICER', 'BIKE']));
  assert.equal(note, 'Kwenye Ripoti unaona wewe mwenyewe na vyeo hivi tu: Manager, Bike, Officer. Kikomo hiki kinawekwa kwenye Settings na msimamizi. / On the Report screen you see yourself and these roles only: Manager, Bike, Officer. The limit is set in Settings by an administrator.');
  assert.equal(V.viewNoteOf(new Set()), 'Kwenye Ripoti unaona wewe mwenyewe tu. Kikomo hiki kinawekwa kwenye Settings na msimamizi. / On the Report screen you see yourself only. The limit is set in Settings by an administrator.');
  assert.ok(!/\d/.test(note), 'no figure');
  assert.equal(V.allowSigOf(new Set(['OFFICER', 'MANAGER'])), 'MANAGER,OFFICER', 'the same allowance, the same stamp, in any order');
  assert.equal(V.allowSigOf(null), '');
});

/* ======================================================== THE REAL DOOR: WHO SEES WHOSE LINE ======================================================= */
test('A MANAGER SEES THEMSELVES AND THE OFFICERS ONLY, AND WHAT IS LEFT ADDS UP: the list, the team table, the days, the categories, the outcomes and the totals', async () => {
  const d = await rep(open(), DEV.M1);
  assert.deepEqual(names(d), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3'], 'themselves, the lost phone line (not a level), and the Officers of the teams their code holds');
  assert.deepEqual(d.teams.map(t => [t.team, t.calls]), [['KONGOWE', 18]], 'only the teams the code holds, as before');
  assert.equal(d.totals.calls, 18, '4 + 1 + 10 + 3');
  assert.equal(d.totals.dials, 18);
  addsUp(d, 'manager');
  // the answer says it in both languages, and the role picker offers only who is in the list
  assert.equal(d.viewNote, V.viewNoteOf(new Set(['OFFICER'])));
  assert.match(d.viewNote, /^Kwenye Ripoti unaona wewe mwenyewe na vyeo hivi tu: Officer\. .* \/ On the Report screen you see yourself and these roles only: Officer\./);
  assert.deepEqual(d.leaderChoices.map(c => c.name), ['MENEJA M1'], 'the leader picker offers the viewer alone');
  nobody(d, ['GMO G1', 'GMO G2', 'GMO G3', 'OPM P1', 'CREDIT C1', 'REC R1', 'EXP E1', 'BIKE B1', 'MENEJA M2', 'MENEJA M3', 'MENEJA M9', 'MENEJA MA', 'MENEJA MZ', 'OFISA A2', 'OFISA A4'], 'manager');
  // the unrestricted report of the same handset (the rule switched off) holds the same figures for the same lines, and more lines
  const all = await rep(open(OFF), DEV.M1);
  assert.equal(all.viewNote, undefined, 'a rule switched off says nothing');
  assert.deepEqual(names(all), KONGOWE_ALL.slice().sort(), 'the same teams, every level');
  for (const u of d.users) {
    const same = all.users.find(x => x.name === u.name && x.phone === u.phone);
    assert.deepEqual(u, same, 'the line of ' + u.name + ' is the same figures, limited or not');
  }
});

test('A GMO SEES THEMSELVES, THE MANAGERS, THE OFFICERS AND BIKE; NOT THE OPM, CREDIT, RECOVERY AND EXPECTED LEADERS, NOR ANOTHER GMO ("no cross-level visibility without an explicit grant")', async () => {
  const d = await rep(open(), DEV.G1);
  assert.deepEqual(names(d), ['BIKE B1', 'GMO G1', 'MENEJA M1', 'MENEJA M2', 'MENEJA M9', 'MENEJA MA', 'MENEJA MZ', LOST, 'OFISA A1', 'OFISA A2', 'OFISA A3']);
  assert.deepEqual(d.teams.map(t => [t.team, t.calls]), [['KONGOWE', 42], ['MBAGALA', 13]]);
  assert.equal(d.totals.calls, 55);
  addsUp(d, 'gmo');
  nobody(d, ['OPM P1', 'CREDIT C1', 'REC R1', 'EXP E1', 'GMO G3'], 'gmo');
  assert.ok(d.users.some(u => u.name === 'MENEJA M9' && /bukoba/i.test(u.position)), 'a Manager written the loose way ("Manager - Bukoba") is a Manager');
  assert.equal(d.viewNote, V.viewNoteOf(new Set(['MANAGER', 'BIKE', 'OFFICER'])));
  assert.deepEqual(d.leaderChoices.map(c => c.name), ['BIKE B1', 'GMO G1', 'MENEJA M1', 'MENEJA M2'], 'the picker offers the levels the GMO is given, and themselves');
  assert.deepEqual(d.teams.map(t => t.manager), ['MENEJA M1', 'MENEJA M2'], 'the managers\' names are theirs to read');
  // another GMO is there, in an unrestricted report of the same handset: the rule is what hides GMO G3
  assert.ok(names(await rep(open(OFF), DEV.G1)).includes('GMO G3'));
});

test('A LEVEL NOBODY GAVE A RULE TO (THE OPM) SEES WHAT IT SAW: the report is the unrestricted one, to the figure, and says nothing of a limit', async () => {
  const d = await rep(open(), DEV.OPM), off = await rep(open(OFF), DEV.OPM);
  assert.deepEqual(names(d), KONGOWE_ALL.slice().sort());
  assert.equal(d.viewNote, undefined);
  assert.deepEqual(d, off, 'with the rule on and with the rule off, an OPM is answered the same');
  assert.deepEqual(d.leaderChoices.map(c => c.name), ['BIKE B1', 'CREDIT C1', 'EXP E1', 'GMO G1', 'MENEJA M1', 'OPM P1', 'REC R1']);
  addsUp(d, 'opm');
});

test('A LEADER WHO HOLDS EVERY TEAM IS LIMITED THE SAME, AND IS NEVER GIVEN THE FIGURES OF THE PART THEY CANNOT SEE: the all-teams Manager', async () => {
  const d = await rep(open(), DEV.MZ);
  assert.deepEqual(names(d), ['MENEJA MZ', LOST, 'OFISA A1', 'OFISA A2', 'OFISA A3', 'OFISA A4'], 'every team the code holds, the Officers of every one of them');
  assert.deepEqual(d.teams.map(t => [t.team, t.calls]), [['KONGOWE', 17], ['MBAGALA', 6], ['TEMEKE', 8]]);
  assert.equal(d.totals.calls, 31);
  addsUp(d, 'all-teams manager');
  assert.deepEqual(d.teams.map(t => t.manager), [null, null, null], 'the three teams\' managers are people of a level this Manager is not given: the cell is empty');
  nobody(d, ['MENEJA M1', 'MENEJA M2', 'MENEJA M3', 'GMO G1', 'OPM P1', 'BIKE B1'], 'all-teams manager');
  assert.deepEqual(d.teamChoices, ['KONGOWE', 'MBAGALA', 'TEMEKE'], 'the team picker is the code\'s teams, as before');
});

test('THE COMPANY\'S AVERAGES, AND WHO IS RED, DO NOT CHANGE WITH WHAT A VIEWER IS GIVEN: a role is red against the average of the whole company\'s role, never of the part in view', async () => {
  for (const who of ['M1', 'G1', 'MZ']) {
    const d = await rep(open(), DEV[who]), all = await rep(open(OFF), DEV[who]);
    const f = flags(d), fa = flags(all);
    for (const k of Object.keys(f)) assert.equal(f[k], fa[k], who + ': ' + k + ' is red or not as in the unrestricted report');
    assert.ok(Object.values(f).some(Boolean), who + ': somebody in view is red, so the comparison is not empty');
    assert.ok(d.roleAvg.length > 0);
    for (const a of d.roleAvg) assert.deepEqual(a, all.roleAvg.find(x => x.role === a.role), who + ': the ' + a.role + ' average is the company\'s own');
    const inView = new Set(d.users.filter(u => !/imepotea/i.test(u.position)).map(u => u.position.split(' - ')[0]));
    for (const a of d.roleAvg) assert.ok(inView.has(a.role), who + ': the legend names ' + a.role + ' and somebody of it is in the list');
  }
  // the all-teams Manager is the sharp case: worked out from the part in view the Manager average would be one person's
  const mz = await rep(open(), DEV.MZ);
  const m = mz.roleAvg.find(a => a.role === 'Manager');
  assert.ok(m && m.n === 5 && m.avg === 3.4, 'five managers, 3.4: the company\'s, not one person\'s');
  assert.equal(mz.users.find(u => u.name === 'MENEJA MZ').reachLow, true, 'and he is red by it');
  assert.ok(!mz.roleAvg.some(a => a.role === 'GMO'), 'no average of a role nobody of whom is in the list');
});

test('A LOST PHONE\'S LINE IS NOT A LEVEL AND STAYS; THE VIEWER IS ALWAYS SEEN, BY THEIR REGISTRATION AND BY THEIR NAME ON A SECOND PHONE', async () => {
  const lines = ['M1', 'G1', 'MZ'].map(async who => (await rep(open(), DEV[who])).users.filter(u => /imepotea/i.test(u.position)).length);
  assert.deepEqual(await Promise.all(lines), [1, 1, 1], 'the lost phone\'s line is in every limited report, as in the unrestricted one');
  const two = open({ tweak: b => { b.call_users.push(lead('0711000204', 'MENEJA M1', 'KONGOWE', 'MANAGEMENT')); b.call_logs.push(...logs('0711000204', 'KONGOWE', 2)); } });
  const d = await rep(two, DEV.M1);
  assert.deepEqual(names(d), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3'], 'the viewer\'s second phone is the viewer: one line, theirs (2 Jan 2027, Part 371)');
  assert.equal(d.totals.calls, 20);
  addsUp(d, 'two phones');
  // a viewer only the report\'s name matches (no registration of their own in the list) is still themselves: the OPM\'s typed rule shows no Officer
  const opm = await rep(open(rule('OPM: GMO')), DEV.OPM);
  assert.deepEqual(names(opm), ['GMO G1', LOST, 'OPM P1'], 'the viewer is in their own list whatever they are given');
});

test('A LEADER REGISTERED WITH NO NAME IS STILL THEMSELVES: their own line stays whatever they are given, because the registration says who the viewer is where the name cannot', async () => {
  // an access code always carries a name, so this is a guard and not a case seen: with no name the viewer cannot be found by name, and only their registration keeps their line
  const db = open({ tweak: b => { b.call_users.push(lead('0711000206', '', 'KONGOWE', 'Manager')); b.call_logs.push(...logs('0711000206', 'KONGOWE', 2)); } });
  const d = await rep(db, 'd0711000206');
  assert.equal(d.ok, true);
  const mine = d.users.filter(u => u.phone === P('0711000206'));
  assert.equal(mine.length, 1, 'the viewer\'s own line is in the report');
  assert.equal(mine[0].calls, 2, 'with their own calls');
  assert.ok(!names(d).some(n => /MENEJA M|GMO G|OPM P|BIKE/.test(n)), 'and nobody of a level they are not given: ' + JSON.stringify(names(d)));
  addsUp(d, 'a leader with no name');
});

test('A PERSON NAMED ON TEAMS & STAFF IN TWO COLUMNS HOLDS BOTH LEVELS AND SEES WHAT EITHER IS GIVEN; ONE WHO ALSO HOLDS A LEVEL WITH NO LIMIT IS NOT LIMITED', async () => {
  // MENEJA M1 is the Manager of Kongowe and also the GMO of another team: a Manager's Officers and a GMO's Managers, Officers and Bike
  const both = open({ tweak: b => b.teams.push({ team: 'ILALA', opm: null, recovery: null, gmo: 'MENEJA M1', manager: null, credit: null, expected: null, bike: null, team_code: 'ILA000' }) });
  const d = await rep(both, DEV.M1);
  assert.deepEqual(names(d), ['BIKE B1', 'MENEJA M1', 'MENEJA M9', 'MENEJA MA', 'MENEJA MZ', LOST, 'OFISA A1', 'OFISA A3'], 'the managers and Bike as well, and still not the OPM, Credit, Recovery, Expected or the GMO');
  assert.equal(d.viewNote, V.viewNoteOf(new Set(['MANAGER', 'BIKE', 'OFFICER'])));
  addsUp(d, 'two columns');
  // ... and the same person also leading Bike (a level with no rule): nothing hidden
  const free = open({ tweak: b => b.teams.push({ team: 'ILALA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: 'MENEJA M1', team_code: 'ILA000' }) });
  const e = await rep(free, DEV.M1);
  assert.deepEqual(names(e), KONGOWE_ALL.slice().sort());
  assert.equal(e.viewNote, undefined);
});

test('A CALL WHOSE REGISTRATION IS GONE IS AN OFFICER\'S LINE, AS THE REPORT READS IT: shown to a viewer who is given the Officers, left out of every figure of one who is not', async () => {
  const gone = { tweak: b => b.call_logs.push({ id: 'kgone1', user_id: 'UGONE', officer: 'AS SYNCED', team: 'KONGOWE', call_date: DAY, duration: 60, portfolio: true, category: 'EXPECTED', outcome: 'CONNECTED', ref: 'RGONE', phone: '0700999999' }) };
  const off = await rep(open({ ...OFF, ...gone }), DEV.M1);
  assert.equal(off.totals.calls, 55, 'every line of the team (54) and the call with no registration (1) when nothing is limited');
  const mgr = await rep(open(gone), DEV.M1);
  assert.equal(mgr.totals.calls, 19, 'a Manager is given the Officers: the call with no registration (an Officer\'s, as the report reads it) is theirs too');
  assert.ok(mgr.users.some(u => u.name === '' && u.calls === 1));
  addsUp(mgr, 'manager and a call with no registration');
  const opm = await rep(open({ ...rule('OPM: GMO'), ...gone }), DEV.OPM);
  assert.equal(opm.totals.calls, 15, 'an OPM who is given the GMOs only: 9 + 5 + 1, and not the call with no registration');
  assert.ok(!opm.users.some(u => u.name === ''));
  addsUp(opm, 'opm and a call with no registration');
});

test('AN ADMINISTRATOR IS NEVER LIMITED, SO THE RULE CAN ALWAYS BE UNDONE: a code that holds Settings, a role that holds it, an ADMIN code, an ADMIN registration', async () => {
  const unlimited = async (db, dev, why) => { const d = await rep(db, dev); assert.equal(d.viewNote, undefined, why + ': no limit is spoken of'); assert.deepEqual(names(d), KONGOWE_ALL.slice().sort(), why + ': every level'); };
  // the Manager whose access code carries the Settings tab (the manager of the rule is a Manager by position, and is not limited)
  await unlimited(open(), DEV.MA, 'a code with the Settings tab');
  // the same by the role's own tabs
  await unlimited(open({ tweak: b => { b.roles = [{ role: 'MANAGER', tabs: ['settings'] }]; } }), DEV.M1, 'a role with the Settings tab');
  // an access code whose role is ADMIN
  await unlimited(open({ tweak: b => { b.access_codes.find(c => c.name === 'MENEJA M1').role = 'ADMIN'; } }), DEV.M1, 'an ADMIN code');
  // a registration whose role is ADMIN (read with no look at the codes at all)
  await unlimited(open({ tweak: b => { b.call_users.find(u => u.name === 'MENEJA M1').role = 'ADMIN'; } }), DEV.M1, 'an ADMIN registration');
  // and the others, with the same rule in force, are limited: the exemption is the Settings tab and nothing else
  assert.notEqual((await rep(open(), DEV.M1)).viewNote, undefined);
  assert.notEqual((await rep(open({ tweak: b => { b.roles = [{ role: 'MANAGER', tabs: ['calls'] }]; } }), DEV.M1)).viewNote, undefined, 'a role with other tabs is limited');
});

test('WHAT IS TYPED IN SETTINGS IS OBEYED: OPM: Manager, GMO adds a rule; Manager: all is the grant; GMO: Officer replaces a default; a dash is off; an unreadable part is not obeyed', async () => {
  // adds a rule for a level that had none
  const opm = await rep(open(rule('OPM: Manager, GMO')), DEV.OPM);
  assert.deepEqual(names(opm), ['GMO G1', 'MENEJA M1', 'MENEJA M9', 'MENEJA MA', 'MENEJA MZ', LOST, 'OPM P1']);
  assert.equal(opm.viewNote, V.viewNoteOf(new Set(['MANAGER', 'GMO'])));
  addsUp(opm, 'typed OPM');
  nobody(opm, ['OFISA A1', 'OFISA A3', 'BIKE B1', 'CREDIT C1', 'REC R1', 'EXP E1'], 'typed OPM');
  assert.deepEqual(opm.teams.map(t => t.manager), ['MENEJA M1'], 'a Manager is given: the team\'s manager is named');
  // the explicit grant
  const grant = await rep(open(rule('Manager: all')), DEV.M1);
  assert.deepEqual(names(grant), KONGOWE_ALL.slice().sort()); assert.equal(grant.viewNote, undefined);
  // what is typed replaces what the owner gave
  const gmo = await rep(open(rule('GMO: Officer')), DEV.G1);
  assert.deepEqual(names(gmo), ['GMO G1', LOST, 'OFISA A1', 'OFISA A2', 'OFISA A3'], 'the Managers and Bike are no longer given');
  addsUp(gmo, 'typed GMO');
  nobody(gmo, ['MENEJA M1', 'MENEJA M2', 'BIKE B1', 'OPM P1'], 'typed GMO');
  assert.deepEqual(gmo.teams.map(t => t.manager), [null, null], 'and the team table no longer names the Managers');
  // a rule for one role leaves the other's default alone
  assert.deepEqual(names(await rep(open(rule('GMO: Officer')), DEV.M1)), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3']);
  // a Manager who is given nobody sees themselves
  const alone = await rep(open(rule('Manager: self')), DEV.M1);
  assert.deepEqual(names(alone), ['MENEJA M1', LOST]);
  assert.match(alone.viewNote, /^Kwenye Ripoti unaona wewe mwenyewe tu\. .* \/ On the Report screen you see yourself only\./);
  addsUp(alone, 'self only');
  // off
  for (const off of ['-', 'off', '\u2014']) assert.deepEqual(names(await rep(open(rule(off)), DEV.M1)), KONGOWE_ALL.slice().sort(), off);
  // a part nobody can read is not obeyed (the screen refuses it; a row typed straight into the database is read this way): the readable part and the defaults stand
  const odd = await rep(open(rule('Manager Officer; GMO: Officer')), DEV.G1);
  assert.deepEqual(names(odd), ['GMO G1', LOST, 'OFISA A1', 'OFISA A2', 'OFISA A3']);
  assert.deepEqual(names(await rep(open(rule('Manager Officer; GMO: Officer')), DEV.M1)), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3'], 'the Manager default stands');
  assert.deepEqual(names(await rep(open(rule('what is this')), DEV.G1)), ['BIKE B1', 'GMO G1', 'MENEJA M1', 'MENEJA M2', 'MENEJA M9', 'MENEJA MA', 'MENEJA MZ', LOST, 'OFISA A1', 'OFISA A2', 'OFISA A3'], 'all unreadable: the owner\'s two lists');
});

test('NOTHING OF A HIDDEN LEVEL IS IN THE ANSWER WHATEVER THE HANDSET ASKS FOR: a team or a leader named in the request, a team outside the code', async () => {
  const hidden = ['GMO G1', 'GMO G2', 'GMO G3', 'OPM P1', 'CREDIT C1', 'REC R1', 'EXP E1', 'BIKE B1', 'MENEJA M2', 'MENEJA M3', 'MENEJA M9', 'MENEJA MA', 'MENEJA MZ'];
  for (const args of [[], ['KONGOWE'], ['KONGOWE', 'GMO G1'], ['', 'OPM P1'], ['MBAGALA', 'GMO G3'], ['TEMEKE'], ['KONGOWE', 'BIKE B1'], ['KONGOWE', 'MENEJA M9']]) {
    const d = await rep(open(), DEV.M1, args);
    nobody(d, hidden, 'the Manager asking ' + JSON.stringify(args));
    for (const u of d.users) assert.ok(['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3'].includes(u.name), u.name + ' is a line the Manager may see');
    addsUp(d, 'manager ' + JSON.stringify(args));
  }
});

test('THE PORTAL\'S CALL REPORTS TAB IS NOT THIS SCREEN AND IS NOT LIMITED: a Manager\'s portal account that holds the Calls tab reads every line of its teams', async () => {
  const user = { code: 'M1X', name: 'MENEJA M1', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['calls'] };
  const p = await C.reportCoreForPortal(open(), user, { from: FROM, to: TO }, NOW);
  assert.deepEqual(names(p), KONGOWE_ALL.slice().sort());
  assert.equal(p.viewNote, undefined);
  const q = await C.reportCoreForPortal(open(), { ...user, name: 'GMO G1', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'] }, { from: FROM, to: TO }, NOW);
  assert.ok(names(q).includes('OPM P1') && names(q).includes('GMO G3'), 'a GMO on the portal sees the OPM and another GMO');
});

/* ================================================================= WHAT IT COSTS /api/call ================================================= */
test('THE RULE\'S ROW IS ASKED FOR ONLY BY A LEADER\'S TAP ON RIPOTI: an officer, a lost phone and every other door ask nothing', async () => {
  const w = watched(open());
  await assert.rejects(rep(w, DEV.A1), /Leader access only/);
  assert.equal(w.w.ripoti, 0, 'an officer\'s handset is refused before the rule is asked for');
  const lostLeader = open({ tweak: b => b.call_users.push(lead('0711000902', 'MENEJA LOST', 'KONGOWE', LOST_ROLE)) });
  const lw = watched(lostLeader);
  await assert.rejects(rep(lw, 'd0711000902'));
  assert.equal(lw.w.ripoti, 0, 'a lost phone is told the outage words and nothing is read for it');
  // the other doors of the call app: the boot, a sync and the lists read no row of the rule
  const dw = watched(open());
  for (const [fn, args] of [['api_callBoot', [DEV.M1]], ['api_callStatus', [DEV.M1]], ['api_callList', [DEV.M1, 'DEF']]]) { try { await callApi(dw, fn, args, NOW); } catch (e) { /* a door this book cannot answer is not what is asked */ } }
  assert.equal(dw.w.ripoti, 0, 'no other door of the call app asks for the rule');
  // and the handset that is allowed: exactly one
  const ok = watched(open());
  await rep(ok, DEV.M1);
  assert.equal(ok.w.ripoti, 1, 'a leader\'s Ripoti asks once');
});

test('ONE READ A MINUTE FOR THE WHOLE PROCESS: kept, shared while in flight, asked again after the minute; a change typed in Settings is felt within it', async () => {
  const w = watched(open());
  await rep(w, DEV.M1); await rep(w, DEV.G1, [], NOW + 1000); await rep(w, DEV.OPM, [], NOW + 59000);
  assert.equal(w.w.ripoti, 1, 'three leaders\' reports inside one minute: one read');
  await rep(w, DEV.M1, [], NOW + 61000);
  assert.equal(w.w.ripoti, 2, 'after the minute: asked again');
  // a change in the row reaches the next report after the minute, and not before
  const db = watched(open());
  const before = await rep(db, DEV.M1);
  assert.deepEqual(names(before), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3']);
  db._dump = db._dump || (n => n); // (the fake's own dump is on the wrapped database)
  const rows = db.w && db._dump('settings');
  rows.push({ key: V.RIPOTI_VIEW_KEY, value: '-' });
  assert.deepEqual(names(await rep(db, DEV.M1, [], NOW + 30000)), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3'], 'half a minute later: the kept reading is still in force');
  assert.deepEqual(names(await rep(db, DEV.M1, [], NOW + 61000)), KONGOWE_ALL.slice().sort(), 'a minute later the typed rule is');
  // two asks at once are one read
  const racing = watched(open());
  const [x, y] = await Promise.all([V.ripotiRuleAsk(racing, NOW), V.ripotiRuleAsk(racing, NOW)]);
  assert.equal(racing.w.ripoti, 1, 'two asks in the same breath share one read'); assert.equal(x, y);
  // clearing it (what a save in Settings does) makes the next ask read again
  V.clearRipotiRule(racing);
  await V.ripotiRuleAsk(racing, NOW + 1);
  assert.equal(racing.w.ripoti, 2);
});

test('WHEN THE ROW CANNOT BE READ THE OWNER\'S TWO LISTS APPLY (THE STRICTER SIDE), THE REPORT STILL ANSWERS, IT IS SAID ONCE AND NOT ASKED AGAIN FOR HALF A MINUTE', async () => {
  const w = warns();
  try {
    for (const mode of ['fail', 'throw']) {
      const db = watched(open(OFF));                  // the row says OFF, which the report must not assume while it cannot read it
      db.w.mode = mode; w.got.length = 0;
      const d = await rep(db, DEV.M1);
      assert.deepEqual(names(d), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3'], mode + ': a Manager is shown what the default gives, never an open report by mistake');
      assert.ok(d.viewNote, mode + ': and told so');
      assert.equal(w.mine().length, 1, mode + ': said once in the logs');
      assert.match(w.mine()[0], /^\[call\] the Ripoti visibility row could not be read: /);
      await rep(db, DEV.G1, [], NOW + 10000);
      assert.equal(db.w.ripoti, 1, mode + ': not asked again for half a minute');
      assert.equal(w.mine().length, 1, mode + ': and not said again');
      db.w.mode = null;
      const later = await rep(db, DEV.M1, [], NOW + 31000);
      assert.equal(db.w.ripoti, 2, mode + ': asked again after the pause');
      assert.deepEqual(names(later), KONGOWE_ALL.slice().sort(), mode + ': and the row, now read, is obeyed (it says off)');
    }
    // the last good reading stands in for ten minutes, and then the owner's two lists
    const st = watched(open(OFF));
    assert.deepEqual(names(await rep(st, DEV.M1)), KONGOWE_ALL.slice().sort());
    st.w.mode = 'fail';
    assert.deepEqual(names(await rep(st, DEV.M1, [], NOW + 90000)), KONGOWE_ALL.slice().sort(), 'a failure after a good reading: the good reading stands in');
    assert.deepEqual(names(await rep(st, DEV.M1, [], NOW + 11 * 60000)), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3'], 'eleven minutes on, with no reading: the owner\'s two lists');
  } finally { w.done(); }
});

test('A SLOW ROW IS WAITED FOR 1.5 SECONDS AT MOST (HERE A SHORTER BUDGET): the report is answered by the owner\'s two lists and the late reading serves the next one', async () => {
  const db = watched(open(OFF));
  db.w.mode = { slow: 300 };
  V._ripotiRuleBudget(25);
  try {
    const t0 = Date.now();
    const d = await rep(db, DEV.M1);
    assert.ok(Date.now() - t0 < 250, 'the report did not wait for the slow row (' + (Date.now() - t0) + ' ms)');
    assert.deepEqual(names(d), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3'], 'answered by the owner\'s two lists');
    await sleep(450);
    assert.deepEqual(names(await rep(db, DEV.M1, [], NOW + 1000)), KONGOWE_ALL.slice().sort(), 'the reading that came late is what the next report uses');
    assert.equal(db.w.ripoti, 1, 'and it was read once');
  } finally { V._ripotiRuleBudget(); }
  assert.equal(V.RIPOTI_RULE_BUDGET_MS, 1500, 'the real wait is a second and a half');
  assert.equal(V.RIPOTI_RULE_TTL_MS, 60000); assert.equal(V.RIPOTI_RULE_PAUSE_MS, 30000); assert.equal(V.RIPOTI_RULE_STALE_MS, 600000);
});

test('THE SETTINGS ROW REFUSES WHAT IT CANNOT READ (NOTHING IS SAVED), ONLY AN ADMIN SAVES IT, AND THE NEXT REPORT FEELS A SAVE AT ONCE', async () => {
  const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings', 'dashboard'] };
  const db = open();
  const row = () => db._dump('settings').find(r => r.key === V.RIPOTI_VIEW_KEY);
  await assert.rejects(portalApi(db, ADMIN, 'settingSet', { key: V.RIPOTI_VIEW_KEY, value: 'Manager Officer; GMO: Officer' }, NOW),
    e => e.status === 400 && /Manager Officer/.test(e.message) && /Hakuna kilichohifadhiwa/.test(e.message) && /Nothing was saved/.test(e.message) && !/GMO: Officer/.test(e.message), 'the part that cannot be read is named, as typed, and only it');
  assert.equal(row(), undefined, 'nothing was saved');
  await assert.rejects(portalApi(db, { code: 'G1X', name: 'A GMO', role: 'GMO', teams: ['KONGOWE'], tabs: ['dashboard'] }, 'settingSet', { key: V.RIPOTI_VIEW_KEY, value: '-' }, NOW), e => e.status === 403);
  assert.equal(row(), undefined, 'a person without Settings saves nothing');
  // a good save: the report that follows, in this process, already reads it (it is not kept for the minute)
  assert.deepEqual(names(await rep(db, DEV.M1)), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3']);
  await portalApi(db, ADMIN, 'settingSet', { key: V.RIPOTI_VIEW_KEY, value: 'Manager: Officer, Bike' }, NOW + 1000);
  assert.equal(row().value, 'Manager: Officer, Bike');
  assert.deepEqual(names(await rep(db, DEV.M1, [], NOW + 2000)), ['BIKE B1', 'MENEJA M1', LOST, 'OFISA A1', 'OFISA A3'], 'the save is felt by the next report');
  await portalApi(db, ADMIN, 'settingSet', { key: V.RIPOTI_VIEW_KEY, value: '-' }, NOW + 3000);
  assert.deepEqual(names(await rep(db, DEV.M1, [], NOW + 4000)), KONGOWE_ALL.slice().sort(), 'a dash is a good save: the rule is off');
  // a blank is a good save too: the owner's two lists
  await portalApi(db, ADMIN, 'settingSet', { key: V.RIPOTI_VIEW_KEY, value: '' }, NOW + 5000);
  assert.deepEqual(names(await rep(db, DEV.M1, [], NOW + 6000)), ['MENEJA M1', LOST, 'OFISA A1', 'OFISA A3']);
  // another key is not this rule's business
  await portalApi(db, ADMIN, 'settingSet', { key: 'COMMISSION_RATE', value: 'Manager Officer' }, NOW + 7000);
});

/* ============================================================ THE HELPER'S OWN VIEW OF THE SAME REPORT ===================================== */
test('CLAUDIAN-PMO IS NOT A WAY AROUND IT: its reading of the calls of a phone leader\'s teams names the people the phone shows and nobody else', async () => {
  const HNOW = Date.parse('2026-07-23T09:00:00Z');          // a day on which nobody has called: the reading lists every line in view by name
  const STD = { sales: 100, col: 100, rec: 120 };
  const fmt = { std: STD, names: teams => teams };
  const as = async (db, who, teams) => {
    const cu = db._dump('call_users').find(u => u.name === NAMED[who]);
    const subject = { source: 'call', leader: true, teams, tabs: [], allTabs: false, cu };
    const { lines } = await D.readViews(db, subject, ['calls'], HNOW, fmt);
    const line = lines.find(l => /^Officers with no call today/.test(l)) || '';
    return { text: lines.join('\n'), who: line.replace(/^[^:]*:/, '').split(/\),?\s*/).map(s => s.replace(/\s*\(.*$/, '').replace(/^\s+|\.$/g, '').trim()).filter(Boolean).sort() };
  };
  D.resetClaudianDataForTests();
  const m1 = await as(open(), 'M1', ['KONGOWE']);
  assert.deepEqual(m1.who, ['MENEJA M1', 'MTU WA KWANZA', 'OFISA A1', 'OFISA A3']);
  assert.match(m1.text, /This week: .*KONGOWE 18\/18/, 'and the week\'s figures are of the lines in view');
  D.resetClaudianDataForTests();
  const g1 = await as(open(), 'G1', ['KONGOWE', 'MBAGALA']);
  assert.deepEqual(g1.who, ['BIKE B1', 'GMO G1', 'MENEJA M1', 'MENEJA M2', 'MENEJA M9', 'MENEJA MA', 'MENEJA MZ', 'MTU WA KWANZA', 'OFISA A1', 'OFISA A2', 'OFISA A3']);
  assert.ok(!/OPM P1|CREDIT C1|REC R1|EXP E1|GMO G3/.test(g1.text), 'no leader of a level the GMO is not given');
  assert.match(g1.text, /MBAGALA 13\/13, KONGOWE 42\/42/);
  // the same teams, an OPM (no rule) and the administrator are read everybody
  D.resetClaudianDataForTests();
  const opm = await as(open(), 'OPM', ['KONGOWE']);
  assert.ok(opm.who.includes('OPM P1') && opm.who.includes('CREDIT C1') && opm.who.includes('MENEJA M9'));
  D.resetClaudianDataForTests();
  const ma = await as(open(), 'MA', ['KONGOWE']);
  assert.ok(ma.who.includes('OPM P1') && ma.who.includes('GMO G1'), 'a Settings holder is never limited here either');
  // the portal's own person (the Calls tab) is not limited
  D.resetClaudianDataForTests();
  const { lines } = await D.readViews(open(), { source: 'portal', allTabs: false, tabs: ['calls'], teams: ['KONGOWE'], leader: false }, ['calls'], HNOW, fmt);
  assert.ok(lines.join('\n').includes('OPM P1'), 'a portal person with the Calls tab reads the whole team');
});

test('A READING KEPT FOR ONE ALLOWANCE IS NEVER GIVEN TO ANOTHER: the Manager\'s reading is not the OPM\'s, in the same minute, on the same database', async () => {
  const HNOW = Date.parse('2026-07-23T09:00:00Z');
  const fmt = { std: { sales: 100, col: 100, rec: 120 }, names: teams => teams };
  const db = open();
  const subj = who => ({ source: 'call', leader: true, teams: ['KONGOWE'], tabs: [], allTabs: false, cu: db._dump('call_users').find(u => u.name === NAMED[who]) });
  D.resetClaudianDataForTests();
  const a = (await D.readViews(db, subj('M1'), ['calls'], HNOW, fmt)).lines.join('\n');
  const b = (await D.readViews(db, subj('OPM'), ['calls'], HNOW, fmt)).lines.join('\n');
  const a2 = (await D.readViews(db, subj('M1'), ['calls'], HNOW, fmt)).lines.join('\n');
  assert.ok(!a.includes('OPM P1') && b.includes('OPM P1'), 'the OPM is given the line the Manager was not');
  assert.equal(a2, a, 'and the Manager, asking again, still is not');
});

/* ======================================================================== WHERE IT LIVES ===================================================== */
test('THE READ IS WHERE IT IS SAID TO BE: one table, one row, only the leader-only report asks for it, the reason is written beside it, and neither /api/upload nor the call core knows the helper', () => {
  const core = read('api/_lib/call-core.js'), view = read('api/_lib/ripoti-view.js');
  assert.ok(!/claudian/i.test(core), 'the call core never contains the word claudian');
  assert.equal((view.match(/\.from\(/g) || []).length, 1, 'the module reads one table'); assert.equal((view.match(/\.from\('settings'\)/g) || []).length, 1);
  assert.match(view, /\.select\('value'\)\.eq\('key', RIPOTI_VIEW_KEY\)\.maybeSingle\(\)/, 'one column of one row');
  assert.equal((core.match(/ripotiRuleAsk\(/g) || []).length, 2, 'asked for in two places of the call core: the leader-only report, and the helper\'s own allowance');
  const at = core.indexOf('const ruleP = ripotiRuleAsk(db, nowMs);');
  assert.ok(at > 0, 'the report starts the read');
  const before = core.slice(Math.max(0, at - 1100), at);
  assert.ok(/THE READ ADDED TO \/api\/call, AND WHY/.test(before) && /leader's tap on Ripoti/.test(before), 'the reason is written beside the read (CLAUDE.md section 1)');
  const rest = core.slice(core.indexOf('async function report(db, [dev, from, to, team, leader, zone], nowMs) {'), at);
  assert.ok(/if \(!cu\.is_leader\) throw new Error\('Leader access only\.'\);/.test(rest), 'and it is asked for after the leader check, so an officer is refused first');
  for (const f of ['api/upload.js', 'api/call.js']) assert.ok(!/ripoti/i.test(read(f)), f + ' knows nothing of it');
  // who imports the module: the call core (the report) and the portal core (the Settings row), nobody else
  const importers = [];
  const walk = dir => { for (const e of fs.readdirSync(new URL('../' + dir, import.meta.url), { withFileTypes: true })) { const p = dir + '/' + e.name; if (e.isDirectory()) walk(p); else if (/\.(js|mjs)$/.test(e.name) && /from '\.\/ripoti-view\.js'|from '\.\.\/api\/_lib\/ripoti-view\.js'|import\('\.\/ripoti-view\.js'\)/.test(read(p))) importers.push(p); } };
  walk('api');
  assert.deepEqual(importers.sort(), ['api/_lib/call-core.js', 'api/_lib/portal-core.js']);
  assert.ok(!/[^\x00-\x7f]/.test(view), 'the module is plain ASCII');
});

test('THE SCREEN AND THE HELPER SAY THE SAME RULE: the Settings card, the helper\'s two cards and its ready answers name the row and the owner\'s two lists', () => {
  const admin = read('public/mod/admin.js');
  assert.ok(admin.includes("key:'RIPOTI_VISIBILITY'") && admin.includes('Manager: Officer; GMO: Manager, Officer, Bike'), 'the card says where the rule is typed and the example');
  assert.ok(admin.indexOf("id:'ripotiView'") > admin.indexOf("id:'restructure'") && admin.indexOf("id:'ripotiView'") < admin.indexOf("id:'thresholds'"), 'the card stands after the restructuring card and before the other thresholds, outside the span the bundle card is read by');
  const cards = read('api/_lib/claudian-cards-data.js');
  for (const id of ['admin-ripoti-visibility', 'calls-ripoti-who-sees-whom']) assert.ok(cards.includes(id), id + ' is a card');
  const faq = read('api/_lib/claudian-faq.js');
  for (const id of ['ripoti-who-sees-whom', 'ripoti-visibility-setting']) assert.ok(faq.includes(id), id + ' is a ready answer');
});
