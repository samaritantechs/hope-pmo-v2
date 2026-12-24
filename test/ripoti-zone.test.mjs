/* THE ZONE LIST ON THE PHONE'S RIPOTI (handbook Part 277).

     "Ati ripoti in phone interface - add zone, so there is timu, zone and usetype. drop list choices. the 5 widgets dats inclusive should stay in the same row"
     "Thats because e.g i sometime need to check perfromance per zone of a gmo"                                                        -- the owner, 22 Dec 2026

   What is held here, through the REAL door of the phone (callApi 'api_callReport') over a made-up book of one company:
     - the zones offered are those of the leader's OWN teams, by the one zone rule (a team's zone is its GMO's: teamsZoned), and by nothing else;
     - choosing one narrows the list, the totals, the team table and the Timu list to that zone's teams, and never widens what the leader may see;
     - a zone nobody offered is ignored, a team outside the zone chosen is not applied, a leader chosen as well narrows inside the zone;
     - the leader's own line stays out when their team is outside the zone, the levels a viewer is not given stay hidden, the red roles are still the company's;
     - what it costs /api/call: the same reads as choosing one team, and not one more;
   and, on the page itself: five controls in one row, the zone travels with the request and with the kept reading, the picture says it. Every name is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';
import { CALL_REPORT_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const C = await import('../api/_lib/call-core.js');
const { pickCards } = await import('../api/_lib/claudian-cards.js');
const { faqMatch } = await import('../api/_lib/claudian-match.js');
const { FAQ, faqAllowed } = await import('../api/_lib/claudian-faq.js');
const V = await import('../api/_lib/ripoti-view.js');
const { callApi, pnorm, h36 } = C;

const CALL = fs.readFileSync(new URL('../public/call.html', import.meta.url), 'utf8');

/* ------------------------------------------------------------------ the book ---------------------------------------------------------------- */
const NOW = Date.parse('2026-07-24T09:00:00Z');
const FROM = '2026-07-20', TO = '2026-07-24', DAY = '2026-07-22';
const P = n => pnorm(n), U = n => 'U' + h36(P(n));
const reg = (phone, name, team, o = {}) => ({ user_id: U(phone), phone: P(phone), name, team, role: 'OFFICER', is_leader: false, active: true, staff_id: null, registered_at: '2026-06-01T08:00:00Z', device_id: 'd' + phone, ...o });
const lead = (phone, name, team, role, o = {}) => reg(phone, name, team, { role, is_leader: true, ...o });
let seq = 0;
const logs = (phone, team, got) => Array.from({ length: got }, () => ({ id: 'z' + (++seq), user_id: U(phone), officer: 'AS SYNCED', team, call_date: DAY, duration: 60, portfolio: true, category: 'EXPECTED', outcome: 'CONNECTED', ref: 'R' + seq, phone: '0700' + String(200000 + seq) }));
/* [registration, customers talked to]. Eight officers, one a team apiece (two on KONGOWE); K1 3, K2 2, M1 4, T1 5, S1 6, B1 7, W1 8, N1 9: the company's officers average 5.5. */
const PEOPLE = [
  [reg('0712000001', 'OFISA K1', 'KONGOWE'), 3], [reg('0712000002', 'OFISA K2', 'KONGOWE'), 2], [reg('0712000003', 'OFISA M1', 'MBAGALA'), 4], [reg('0712000004', 'OFISA T1', 'TEMEKE'), 5],
  [reg('0712000005', 'OFISA S1', 'SENGEREMA'), 6], [reg('0712000006', 'OFISA B1', 'BARIADI'), 7], [reg('0712000007', 'OFISA W1', 'MWANZA'), 8], [reg('0712000008', 'OFISA N1', 'NOWHERE'), 9],
  [lead('0712000101', 'MENEJA M1', 'KONGOWE', 'MANAGEMENT'), 1], [lead('0712000102', 'MENEJA ZOTE', 'KONGOWE', 'Manager'), 1], [lead('0712000103', 'MENEJA T', 'TEMEKE', 'Manager'), 1],
  [lead('0712000201', 'GMO G1', 'KONGOWE', 'MANAGEMENT'), 1], [lead('0712000202', 'OPM P1', 'KONGOWE', 'MANAGEMENT'), 1],
];
const DEV = { ZOTE: 'd0712000102', M1: 'd0712000101', T: 'd0712000103', G1: 'd0712000201' };
const OFFICERS_OF = { 'DAR CENTER': ['OFISA K1', 'OFISA K2', 'OFISA M1'], 'LAKE ZONE': ['OFISA S1', 'OFISA T1'], WEST: ['OFISA B1'] };
const everyone = PEOPLE.map(p => p[0].name);
const book = ({ settings = [] } = {}) => ({
  teams: [
    { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'GMO G1', manager: 'MENEJA M1', opm: 'OPM P1', team_code: 'KON123' },
    { team: 'MBAGALA', zone: null, gmo: 'GMO G1', manager: null, team_code: 'MBA456' },                 // no cell of its own: its GMO's DAR CENTER
    { team: 'TEMEKE', zone: 'Lake  Zone', gmo: 'GMO G2', manager: 'MENEJA T', team_code: 'TEM789' },    // a doubled blank and another case
    { team: 'SENGEREMA', zone: 'LAKE ZONE', gmo: 'GMO G3', team_code: 'SEN111' },
    { team: 'BARIADI', zone: 'WEST', gmo: 'GMO G3', team_code: 'BAR222' },
    { team: 'MWANZA', zone: null, gmo: 'GMO G3', team_code: 'MWA333' },                                // its GMO is on two zones: none
    { team: 'NOWHERE', zone: '-', gmo: '-', team_code: 'NOW444' },                                     // nobody named, no zone
  ],
  access_codes: [
    { code: 'M1X', name: 'MENEJA M1', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] },
    { code: 'ZZX', name: 'MENEJA ZOTE', role: 'MANAGER', teams: null, tabs: [] },
    { code: 'TTX', name: 'MENEJA T', role: 'MANAGER', teams: ['TEMEKE', 'MWANZA'], tabs: [] },
    { code: 'G1X', name: 'GMO G1', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], tabs: [] },
  ],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, ...settings],
  call_users: PEOPLE.map(p => ({ ...p[0] })),
  call_logs: PEOPLE.flatMap(([r, got]) => logs(r.phone, r.team, got)),
  staff_registry: [],
});
/** The rule of who sees whom (handbook Part 272) is switched off here so that the zone is the only thing that narrows; one test below switches it on. */
const open = (o = { settings: [{ key: V.RIPOTI_VIEW_KEY, value: '-' }] }) => fakeDb(book(o), { rpc: CALL_REPORT_RPC });
const rep = (db, dev, { team = '', leader = '', zone = '' } = {}) => callApi(db, 'api_callReport', [dev, FROM, TO, team, leader, zone], NOW);
const names = d => d.users.map(u => u.name).sort();
const officers = d => names(d).filter(n => n.startsWith('OFISA'));
const sum = (rows, k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
const addsUp = (d, why) => {
  for (const k of ['calls', 'dials', 'pfCalls', 'pfDials']) assert.equal(d.totals[k], sum(d.users, k), why + ': totals.' + k + ' is the lines added up');
  assert.equal(sum(d.teams, 'calls'), d.totals.calls, why + ': the team table adds up to the totals');
};
/** Nothing of the people who are not in this answer: not a name anywhere in it. Two lists of CHOICES are the exceptions, made by the viewer's own permission and not by the choice made: the
 *  leader list (it was already so when a team is chosen, and the page offers no leader box) and the words of the zone list, which name each zone's GMO as the HR lists do (Part 306, the
 *  owner's order of 23 Dec): a name on a zone, never a figure or a line of that GMO; a test above holds exactly what those words say. */
const nobodyElse = (d, shown, why) => { const { leaderChoices, zoneGmos, ...rest } = d; const blob = JSON.stringify(rest); for (const n of everyone) if (!shown.includes(n)) assert.ok(!blob.includes(n), why + ': "' + n + '" is not in the answer at all'); };

/* ================================================================ WHICH ZONES ARE OFFERED ================================================================ */
test('THE ZONES OFFERED ARE THOSE OF THE LEADER\'S OWN TEAMS, BY THE ONE ZONE RULE: an empty cell takes its GMO\'s zone, a GMO over two zones gives none, a dash is no zone', async () => {
  const all = await rep(open(), DEV.ZOTE);
  assert.deepEqual(all.zoneChoices, ['DAR CENTER', 'LAKE ZONE', 'WEST'], 'MWANZA (its GMO is on two zones) and NOWHERE add none; the doubled blank and the case are one LAKE ZONE');
  assert.equal(all.zone, '', 'nothing chosen: nothing is said to be chosen');
  assert.deepEqual((await rep(open(), DEV.G1)).zoneChoices, ['DAR CENTER'], 'MBAGALA has no cell of its own and reads DAR CENTER through its GMO');
  assert.deepEqual((await rep(open(), DEV.T)).zoneChoices, ['LAKE ZONE'], 'TEMEKE and MWANZA: only the zones their own teams have');
  assert.deepEqual((await rep(open(), DEV.M1)).zoneChoices, ['DAR CENTER']);
});

test('EACH ZONE IS NAMED WITH ITS GMO, AS THE HR LISTS DO (Part 306): only the zones offered, the busiest GMO first, never a GMO of a zone the leader does not hold', async () => {
  assert.deepEqual((await rep(open(), DEV.ZOTE)).zoneGmos, { 'DAR CENTER': 'GMO G1', 'LAKE ZONE': 'GMO G2 / GMO G3', WEST: 'GMO G3' });
  assert.deepEqual((await rep(open(), DEV.M1)).zoneGmos, { 'DAR CENTER': 'GMO G1' }, 'the GMOs of other zones are not told');
  assert.deepEqual((await rep(open(), DEV.T)).zoneGmos, { 'LAKE ZONE': 'GMO G2 / GMO G3' });
  const m = await rep(fakeDb(book(), { rpc: CALL_REPORT_RPC }), DEV.M1);          // the rule at its default: a Manager is not given the GMO's LINE
  assert.deepEqual(m.zoneGmos, { 'DAR CENTER': 'GMO G1' }, 'the zone is still named with its GMO, as the owner asked');
  assert.ok(!m.users.some(u => u.name === 'GMO G1'), 'and the GMO has no line, so no figure of theirs is shown');
  const d = await rep(open(), DEV.ZOTE, { zone: 'WEST' });
  assert.equal(d.zone, 'WEST', 'the value chosen stays the plain zone');
  assert.deepEqual(d.zoneGmos, { 'DAR CENTER': 'GMO G1', 'LAKE ZONE': 'GMO G2 / GMO G3', WEST: 'GMO G3' }, 'every zone stays offered with its GMO');
});

/* ================================================================ WHAT A CHOICE DOES ======================================================================== */
test('CHOOSING A ZONE NARROWS THE LIST, THE TOTALS, THE TEAM TABLE AND THE TIMU LIST to that zone\'s teams, and nothing outside it is anywhere in the answer', async () => {
  const db = open();
  const whole = await rep(db, DEV.ZOTE);
  assert.equal(officers(whole).length, 8);
  for (const [zone, want] of Object.entries(OFFICERS_OF)) {
    const d = await rep(db, DEV.ZOTE, { zone });
    assert.equal(d.zone, zone);
    assert.deepEqual(officers(d), want.slice().sort(), zone);
    addsUp(d, zone);
    assert.ok(d.teamChoices.every(t => ['KONGOWE', 'MBAGALA', 'TEMEKE', 'SENGEREMA', 'BARIADI'].includes(t)) && d.teamChoices.length === (zone === 'WEST' ? 1 : 2), zone + ': the Timu list is that zone\'s teams');
    assert.deepEqual(d.zoneChoices, whole.zoneChoices, 'and every zone stays offered, so another can be chosen');
    for (const u of d.users) assert.equal(u.calls, whole.users.find(x => x.name === u.name && x.phone === u.phone).calls, zone + ': a line is the same figures with or without a zone');
  }
  const lake = await rep(db, DEV.ZOTE, { zone: 'LAKE ZONE' });
  nobodyElse(lake, ['OFISA T1', 'OFISA S1', 'MENEJA T'], 'lake');
});

test('THE ZONE IS TAKEN AS TYPED BY A PHONE: another case and doubled blanks are the same zone', async () => {
  const db = open();
  const d = await rep(db, DEV.ZOTE, { zone: '  lake    zone ' });
  assert.equal(d.zone, 'LAKE ZONE');
  assert.deepEqual(officers(d), ['OFISA S1', 'OFISA T1']);
});

test('A ZONE NOBODY OFFERED IS IGNORED, exactly as a team or a leader nobody offered is: the answer is the report without a zone', async () => {
  const db = open();
  const plain = await rep(db, DEV.G1);
  for (const zone of ['WEST', 'LAKE ZONE', 'NO SUCH ZONE', '-', '   ', 'DAR CENTER\u0000']) {
    const d = await rep(db, DEV.G1, { zone });
    assert.equal(d.zone, '', JSON.stringify(zone));
    assert.deepEqual({ users: d.users, totals: d.totals, teams: d.teams, teamChoices: d.teamChoices }, { users: plain.users, totals: plain.totals, teams: plain.teams, teamChoices: plain.teamChoices }, JSON.stringify(zone) + ': nothing changed');
  }
});

test('A ZONE NEVER WIDENS WHAT A LEADER MAY SEE: a GMO who holds two teams of DAR CENTER and asks for it is shown those two; a leader whose code holds nothing of a zone gets nothing of it', async () => {
  const db = open();
  const g = await rep(db, DEV.G1, { zone: 'DAR CENTER' });
  assert.deepEqual(officers(g), ['OFISA K1', 'OFISA K2', 'OFISA M1']);
  nobodyElse(g, ['OFISA K1', 'OFISA K2', 'OFISA M1', 'GMO G1', 'MENEJA M1', 'MENEJA ZOTE', 'OPM P1'], 'gmo');
  const t = await rep(db, DEV.T, { zone: 'LAKE ZONE' });
  assert.deepEqual(officers(t), ['OFISA T1'], 'MWANZA has no zone, so it is not in LAKE ZONE even for the leader who holds it');
  nobodyElse(t, ['OFISA T1', 'MENEJA T'], 't');
});

test('A TEAM OUTSIDE THE ZONE CHOSEN IS NOT APPLIED: the zone stands, the team is not shown as chosen, and the other zone\'s team is nowhere in the answer', async () => {
  const db = open();
  const d = await rep(db, DEV.ZOTE, { zone: 'DAR CENTER', team: 'TEMEKE' });
  assert.equal(d.team, '');
  assert.deepEqual(officers(d), ['OFISA K1', 'OFISA K2', 'OFISA M1']);
  assert.ok(!d.teamChoices.includes('TEMEKE'));
  nobodyElse(d, names(d), 'd');
  // a team inside it is applied
  const k = await rep(db, DEV.ZOTE, { zone: 'DAR CENTER', team: 'MBAGALA' });
  assert.equal(k.team, 'MBAGALA');
  assert.deepEqual(officers(k), ['OFISA M1']);
});

test('A LEADER CHOSEN AS WELL NARROWS INSIDE THE ZONE: GMO G3 is over three teams, and WEST leaves BARIADI', async () => {
  const db = open();
  const d = await rep(db, DEV.ZOTE, { leader: 'GMO G3', zone: 'WEST' });
  assert.equal(d.zone, 'WEST');
  assert.equal(d.leader, 'GMO G3');
  assert.deepEqual(officers(d), ['OFISA B1']);
  const lake = await rep(db, DEV.ZOTE, { leader: 'GMO G3', zone: 'LAKE ZONE' });
  assert.deepEqual(officers(lake), ['OFISA S1'], 'and his other teams are left out: MWANZA has no zone');
});

test('THE LEADER\'S OWN LINE STAYS OUT WHEN THEIR TEAM IS OUTSIDE THE ZONE (the rule of looking at somebody else\'s book), and stays in when it is inside', async () => {
  const db = open();
  assert.ok(names(await rep(db, DEV.ZOTE)).includes('MENEJA ZOTE'), 'own line in the plain report');
  assert.ok(names(await rep(db, DEV.ZOTE, { zone: 'DAR CENTER' })).includes('MENEJA ZOTE'), 'KONGOWE is in DAR CENTER');
  assert.ok(!names(await rep(db, DEV.ZOTE, { zone: 'LAKE ZONE' })).includes('MENEJA ZOTE'), 'and is not in LAKE ZONE');
});

test('THE ROLES STAY RED AGAINST THE COMPANY\'S AVERAGE, never against the zone\'s own: every officer of DAR CENTER is below the 5.5 of the company, though one of them is not below the zone\'s 3', async () => {
  const db = open();
  const whole = await rep(db, DEV.ZOTE);
  const flag = d => Object.fromEntries(d.users.map(u => [u.name, !!u.reachLow]));
  assert.deepEqual(['OFISA K1', 'OFISA K2', 'OFISA M1', 'OFISA T1', 'OFISA S1'].map(n => flag(whole)[n]), [true, true, true, true, false]);
  const zoned = await rep(db, DEV.ZOTE, { zone: 'DAR CENTER' });
  assert.deepEqual(['OFISA K1', 'OFISA K2', 'OFISA M1'].map(n => flag(zoned)[n]), [true, true, true], 'the zone\'s own officers average 3: K1 (3) would not be red by that');
  assert.match(JSON.stringify(zoned.roleAvg), /5\.5/, 'and the line under the table says the company\'s');
});

test('THE LEVELS A VIEWER IS NOT GIVEN STAY HIDDEN WITH A ZONE CHOSEN (handbook Part 272): a Manager sees their Officers, not the OPM or the GMO of the zone', async () => {
  const db = fakeDb(book(), { rpc: CALL_REPORT_RPC });                          // the rule at its default
  const d = await rep(db, DEV.M1, { zone: 'DAR CENTER' });
  assert.deepEqual(names(d), ['MENEJA M1', 'OFISA K1', 'OFISA K2']);
  nobodyElse(d, names(d), 'm1');
});

/* ================================================================ WHAT IT COSTS /api/call ==================================================================== */
test('NO READ ADDED: a zone costs exactly what a team costs, and a report with neither costs one grouped read less', async () => {
  const count = async args => {
    const db = open(); const seen = [];
    const from = db.from.bind(db), rpc = db.rpc.bind(db);
    db.from = n => { seen.push('from ' + n); return from(n); };
    db.rpc = (n, a) => { seen.push('rpc ' + n); return rpc(n, a); };
    await rep(db, DEV.ZOTE, args);
    return seen.sort();
  };
  const plain = await count({}), team = await count({ team: 'KONGOWE' }), zone = await count({ zone: 'DAR CENTER' });
  assert.deepEqual(zone, team, 'a zone is a narrowed report, like a team');
  assert.equal(zone.filter(x => x === 'from teams').length, plain.filter(x => x === 'from teams').length, 'the teams are read once: the zone list is worked out from the rows already in hand');
  assert.equal(zone.length, plain.length + 1, 'the one extra read is the company\'s averages, which only a narrowed report needs: ' + zone.join(', '));
});

/* ================================================================ THE PAGE ================================================================================== */
const DASH = String.fromCharCode(0x2014);
const fnText = (src, name) => {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' is on the page');
  return src.slice(i, src.indexOf('\n}\n', i) + 2);
};
/** Draw Ripoti for one answer of the server on a stand-in page and hand back what was written, the elements, and what the change handlers did. */
function drawn(d, state = {}) {
  const i = CALL.indexOf('function $(s,r)'), j = CALL.indexOf('function isoToday('), k = CALL.indexOf('var CALL_CAT_LABEL_ ='), l = CALL.indexOf('/* ================= Ripoti -> JPG');
  const els = {}, el = sel => els[sel] || (els[sel] = { sel, innerHTML: '', classList: { add() {}, remove() {}, toggle() {} }, querySelectorAll: () => [], getAttribute: () => null });
  const asked = [];
  const S = { repData: d, repFrom: '2026-12-12', repTo: '2026-12-13', repTeam: '', repZone: '', repRole: '', repSort: null, ...state };
  const sb = vm.createContext({ document: { querySelector: el, querySelectorAll: () => [] }, S, renderReports: () => asked.push({ ...S }), ripotiJpg_() {}, console });
  vm.runInContext(CALL.slice(i, j) + '\n' + CALL.slice(k, l) + '\n' + fnText(CALL, 'drawReports'), sb, { filename: 'call.html (Ripoti)' });
  vm.runInContext('drawReports()', sb);
  return { html: els['#body'].innerHTML, els, S, asked };
}
const ANSWER = { totals: { dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0, ratio: 0, pfCalls: 0, pfDials: 0 }, users: [], byCategory: [], debugScope: ['KONGOWE'],
  teamChoices: ['KONGOWE', 'MBAGALA'], team: '', zoneChoices: ['DAR CENTER', 'LAKE ZONE'], zone: '', reachKnown: true, staffIdRule: true, rulePf: 'x' };

test('THE ZONE LIST SAYS WHO THE GMO IS; the value stays the plain zone and a name is drawn as text', () => {
  const gmos = { 'DAR CENTER': 'GMO G1', 'LAKE ZONE': '<img src=x onerror=1>' };
  const r = drawn({ ...ANSWER, zoneGmos: gmos, zone: 'DAR CENTER' });
  assert.match(r.html, /<option value="DAR CENTER" selected>DAR CENTER - GMO G1<\/option>/);
  assert.ok(r.html.includes('<option value="LAKE ZONE">LAKE ZONE - &lt;img src=x onerror=1&gt;</option>') && !r.html.includes('<img src=x'), 'escaped');
  assert.match(drawn({ ...ANSWER, zoneGmos: {} }).html, /<option value="LAKE ZONE">LAKE ZONE<\/option>/, 'no GMO named: the plain zone');
});

test('FIVE CONTROLS IN ONE ROW, IN THE OWNER\'S ORDER: the two dates, Timu, Zone, the kind of user; the zones are the server\'s, the chosen one is shown', () => {
  const r = drawn(ANSWER);
  const row = r.html.slice(r.html.indexOf('<div class="rangebar five">'), r.html.indexOf('</div>', r.html.indexOf('<div class="rangebar five">')));
  assert.deepEqual([...row.matchAll(/id="(rep[A-Za-z]+)"/g)].map(m => m[1]), ['repFrom', 'repTo', 'repTeam', 'repZone', 'repRole']);
  assert.equal((r.html.match(/class="rangebar/g) || []).length, 1, 'one row of controls, not two');
  assert.match(row, /<select id="repZone" title="Zone"><option value="">Zone<\/option><option value="DAR CENTER">DAR CENTER<\/option><option value="LAKE ZONE">LAKE ZONE<\/option><\/select>/);
  const chosen = drawn({ ...ANSWER, zone: 'LAKE ZONE' });
  assert.match(chosen.html, /<option value="LAKE ZONE" selected>LAKE ZONE<\/option>/);
  assert.match(chosen.html, /id="repScope"[^>]*>[^<]*Zone LAKE ZONE \u00B7 /, 'and the scope line says which zone these figures are');
  assert.doesNotMatch(drawn(ANSWER).html, /id="repScope"[^>]*>[^<]*Zone /, 'and says nothing of one when none is chosen');
  const none = drawn({ ...ANSWER, zoneChoices: [] });
  assert.match(none.html, /<select id="repZone" title="Zone"><option value="">Zone<\/option><\/select>/, 'a leader whose teams have no zone has an empty list, not a missing control');
  // a chosen list is marked, so it is given the room its name needs
  const person = { name: 'MTU WA JARIBIO', team: 'KONGOWE', position: 'Officer', dials: 1, calls: 1, pfCalls: 1, pfDials: 1, duration: 60, otherDuration: 0, portfolio: 1, nonPortfolio: 0, connected: 1, ratio: 100 };
  const all = drawn({ ...ANSWER, users: [person], team: 'KONGOWE', zone: 'DAR CENTER' }, { repRole: 'OFFICER' }).html;
  for (const sel of ['repTeam', 'repZone', 'repRole']) assert.match(all, new RegExp('<select id="' + sel + '" title="[^"]*" class="set">'), sel + ' chosen is marked');
  assert.doesNotMatch(drawn(ANSWER).html, /class="set"/, 'nothing chosen, nothing marked');
  assert.match(CALL, /\.rangebar\.five select\.set\{flex-grow:/, 'and the mark is what gives it the room');
});

test('A ZONE CHOSEN ASKS AGAIN FOR THAT ZONE, and drops a team chosen before (it may not be in the zone)', () => {
  const r = drawn(ANSWER, { repTeam: 'MBAGALA' });
  r.els['#repZone'].onchange.call({ value: 'LAKE ZONE' });
  assert.equal(r.S.repZone, 'LAKE ZONE');
  assert.equal(r.S.repTeam, '');
  assert.equal(r.asked.length, 1);
  assert.equal(r.asked[0].repZone, 'LAKE ZONE');
});

test('THE ZONE TRAVELS WITH THE REQUEST AND WITH THE KEPT READING, and the picture and its file name say it', () => {
  assert.match(CALL, /srv\('api_callReport', DEV, S\.repFrom, S\.repTo, S\.repTeam, S\.repLeader, S\.repZone\)/);
  assert.match(fnText(CALL, 'reportsKey_'), /S\.repZone/, 'a reading for one zone is never shown for another');
  const jpg = fnText(CALL, 'ripotiJpg_');
  assert.match(jpg, /'Zone ' \+ zoneSel\.value/);
  assert.match(jpg, /S\.repZone\.toLowerCase\(\)/, 'the file name');
  // a picture is an SVG, and one <br> (the role under a name) is not XML: serialised as HTML, the image never loads and the button only says it failed
  assert.match(jpg, /new XMLSerializer\(\)\.serializeToString\(clone\)/);
  assert.doesNotMatch(jpg, /clone\.outerHTML/);
});

test('A DATE IS A SMALL CHIP: dd/mm, the year only when it is not this one, the real date box over it, and no dash where a date is missing', () => {
  const sb = vm.createContext({ console });
  const i = CALL.indexOf('function $(s,r)'), j = CALL.indexOf('function isoToday(');
  vm.runInContext(CALL.slice(i, j) + '\n' + fnText(CALL, 'dateShort_') + '\n' + fnText(CALL, 'dateChip_'), sb, { filename: 'call.html (chips)' });
  const y = new Date().getFullYear();
  assert.equal(sb.dateShort_(y + '-03-07'), '07/03');
  assert.equal(sb.dateShort_('2019-03-07'), '07/03/19');
  for (const bad of ['', null, undefined, 'x', '2019-3-7']) assert.equal(sb.dateShort_(bad), DASH, String(bad));
  const chip = sb.dateChip_('repFrom', y + '-03-07', 'Kuanzia / From');
  assert.equal(chip, '<label class="datechip" title="Kuanzia / From"><span>07/03</span><input type="date" id="repFrom" value="' + y + '-03-07" aria-label="Kuanzia / From"></label>');
  assert.match(sb.dateChip_('a', '"><img>', 'l'), /value="&quot;&gt;&lt;img&gt;"/, 'what a phone kept is escaped');
});

/* ================================================================ THE HELPER KNOWS IT ======================================================================= */
const PHONE_LEADER = { source: 'call', allTabs: false, tabs: [], leader: true }, PHONE_OFFICER = { source: 'call', allTabs: false, tabs: [], leader: false };
const PORTAL_ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
const ASKED = ['How do I see one zone\'s performance on Ripoti?', 'Naonaje utendaji wa zone moja kwenye Ripoti?', 'how can I check performance per zone of a gmo'];

test('CLAUDIAN-PMO KNOWS THE ZONE LIST: the card reaches a phone leader who asks, never a phone officer (the report is the leader\'s); the ready answer is offered to phone leaders only', () => {
  const card = c => c.map(x => x.id).includes('calls-ripoti-zone');
  for (const q of ASKED) {
    assert.ok(card(pickCards(PHONE_LEADER, q)), 'a phone leader is sent the card: ' + q);
    assert.ok(!card(pickCards(PHONE_OFFICER, q)), 'a phone officer is not: ' + q);
    const m = faqMatch(PHONE_LEADER, q);
    assert.equal(m.best && m.best.id, 'ripoti-zone', 'and answered when the AI is off: ' + q);
    for (const s of [PHONE_OFFICER, PORTAL_ADMIN]) { const r = faqMatch(s, q); assert.ok((!r.best || r.best.id !== 'ripoti-zone') && !(r.near || []).some(n => n.id === 'ripoti-zone'), 'not offered to ' + (s.source === 'call' ? 'an officer' : 'the portal') + ': ' + q); }
  }
  const entry = FAQ.find(e => e.id === 'ripoti-zone');
  assert.ok(entry && faqAllowed(entry, PHONE_LEADER) && !faqAllowed(entry, PHONE_OFFICER) && !faqAllowed(entry, PORTAL_ADMIN));
});

test('WHAT THE HELPER SAYS IS WHAT THE SCREEN DOES: the zone list stands between Team and user type, a team\'s zone is its own or its GMO\'s shared one, a chosen team is dropped, teams without one are left out', () => {
  const entry = FAQ.find(e => e.id === 'ripoti-zone');
  const card = fs.readFileSync(new URL('../api/_lib/claudian-cards-data.js', import.meta.url), 'utf8').split('\n').find((l, i, a) => i > 0 && a[i - 2] && a[i - 2].includes('"calls-ripoti-zone"'));
  assert.ok(card && /^\s*text: "/.test(card), 'the card\'s own text line');
  assert.match(card, /between Team and user type/);
  assert.match(card, /its own, or its GMO's when all that GMO's teams share one/);
  assert.match(card, /Teams with no zone are not listed\. Choosing a zone drops a chosen team\./);
  assert.match(entry.en.a, /between Team and user type/);
  assert.match(entry.sw.a, /Zone/);
  assert.match(entry.sw.a, /GMO/);
  // and the page really stands them in that order (the five-control test above) and drops the team (the change test above)
});

/* A GMO'S LINE NAMES THEIR ZONE (the owner, 23 Dec 2026: "At gmo name list in ripoti, you put name, team and role instead or name, zone and role"). The zone is the sign-in's: the teams that
   name the person, else the registered team's, else NO ZONE SET. Only GMO lines carry it; every other line keeps its team. */
test('A GMO\'S LINE NAMES THEIR ZONE: by the teams that name them, two zones both named, none says NO ZONE SET; nobody else\'s line changes', async () => {
  const b = book({ settings: [{ key: V.RIPOTI_VIEW_KEY, value: '-' }] });
  b.call_users.push(lead('0712000203', 'GMO G3', 'TEMEKE', 'MANAGEMENT'), lead('0712000204', 'GMO Z', 'NOWHERE', 'GMO'));
  b.call_logs.push(...logs('0712000203', 'TEMEKE', 1), ...logs('0712000204', 'NOWHERE', 1));
  const d = await rep(fakeDb(b, { rpc: CALL_REPORT_RPC }), DEV.ZOTE);
  const zoneOf = n => d.users.find(u => u.name === n).zone;
  assert.equal(zoneOf('GMO G1'), 'DAR CENTER', 'KONGOWE, and MBAGALA whose empty cell takes its GMO\'s zone');
  assert.equal(zoneOf('GMO G3'), 'LAKE ZONE, WEST', 'named on teams of two zones: both, and not the zone of the team they registered on');
  assert.equal(zoneOf('GMO Z'), 'NO ZONE SET');
  assert.deepEqual(d.users.filter(u => u.zone !== undefined).map(u => u.name).sort(), ['GMO G1', 'GMO G3', 'GMO Z'], 'only the GMO lines');
});

