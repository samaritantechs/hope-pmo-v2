/* PROMOTION RECOMMENDATIONS -- an admin puts one person forward, asks chosen roles what they think and reads the average (handbook Part 267). The owner, 12 Dec 2026, the tasking, item 21:

     "admin promotion-recommendation workflow: notifies chosen roles, comments, an average checkrate/scale result."

   Held here, through the real door (portalApi), with made-up people and made-up codes (test/promotion-fixture.mjs):
     - the pure rules (api/_lib/promotion.js): the scale, the roles chosen, a rating, how a case is closed, who is asked, the result, the bell's items;
     - OPEN: one person from HR's registry (not Inactive, not oneself by name or by the staff ID on the access code, in a zone this person reaches), the roles asked, an optional
       proposed role and note; the scale of the Settings row is kept on the case; ONE PRESS OF SAVE IS ONE CASE and a person has one open case at a time; every refusal writes nothing;
     - REACH: the advance desk's own zone rule, AT THE DATABASE, as the Recommendations tab's;
     - THE LIST AND THE DETAIL: open first, the closed ones of the last 180 days after them, the average, the lowest and the highest; the detail shows who rated what;
     - RATE: a whole number from 1 to the case's own scale, replaced while the case is open; the role must be asked, the person must not be the one it is about, a closed case takes none;
       nobody reads another person's rating or comment; nothing is kept under the access code;
     - CLOSE: four outcomes, once, and the ratings stay as they were;
     - THE BELL: the portal's bell gains one item for each open case asked of the person, from ONE kept read, never from the phone's door;
     - THE DOOR: the six functions, the tab gates (the asked side needs none), the view-only wall, the audit list, no access code in any answer, no table missing is an error;
     - COST: nothing on /api/upload or /api/call knows of it.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NOW, DAY, iso, TEAMS, ADMIN, GMO, GMO_W, WIDE, NOZONER, VIEW, CREDIT, CREDIT2, DAUDI, MANAGER, LINKED, HR, NOTAB, OTHERTAB, VIEW_ASKED, CODES, SECRETS,
  caseId, kase, rated, mk, setting, watch, refusing } from './promotion-fixture.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const P = await import('../api/_lib/promotion.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED, subjectOf } = await import('../api/_lib/audit.js');
const { PAGE_KEY } = await import('../api/_lib/supabase.js');

const SIX = ['promoAdminList', 'promoAdminDetail', 'promoAdminOpen', 'promoAdminClose', 'promoMine', 'promoRate'];
const call = (db, user, fn, args = {}, at = NOW) => portalApi(db, user, fn, args, at);
const refused = (p, status, re) => assert.rejects(p, e => { assert.equal(e.status, status, String(e.message)); if (re) assert.match(e.message, re); return true; });
const snap = (db, names) => JSON.stringify(names.map(n => db._dump(n)));
const BEYOND = ['teams', 'access_codes', 'staff_registry', 'settings', 'roles'];         // what a promotion case may never reach
const cases = db => db._dump('promotion_cases');
const ratings = db => db._dump('promotion_ratings');
const open = (db, user, o = {}) => call(db, user, 'promoAdminOpen', { key: 'S1', roles: ['CREDIT ANALYST', 'MANAGER'], sid: 'press-1', ...o });
const rate = (db, user, c, n, o = {}) => call(db, user, 'promoRate', { key: c.id, rating: n, comment: 'Good', ...o });
const close = (db, user, c, what = 'recommended', o = {}) => call(db, user, 'promoAdminClose', { key: c.id, what, note: 'Agreed', ...o });

/* ---------------- the pure rules ---------------- */

test('THE CONSTANTS: the migration file, the Settings row, the scale 5 (two to ten), the four ways to close, the limits', () => {
  assert.equal(P.PROMO_FILE, 'db/RUN-ME-129-promotion-cases.sql');
  assert.equal(P.PROMO_SCALE_KEY, 'PROMOTION_SCALE');
  assert.deepEqual([P.PROMO_SCALE_DEFAULT, P.PROMO_SCALE_MIN, P.PROMO_SCALE_MAX], [5, 2, 10]);
  assert.deepEqual(P.PROMO_OUTCOMES, ['recommended', 'not_yet', 'no', 'withdrawn']);
  assert.deepEqual([P.PROMO_ROLES_MAX, P.PROMO_NOTE_MAX, P.PROMO_COMMENT_MAX, P.PROMO_SHOWN, P.PROMO_KEEP_DAYS, P.PROMO_BELL_MAX, P.PROMO_BELL_LIMIT], [12, 400, 400, 60, 180, 10, 60]);
  assert.ok(fs.existsSync(new URL('../' + P.PROMO_FILE, import.meta.url)), 'the file named is there');
});

test('PROMOSCALEOF: blank is five; a whole number from two to ten is read; anything else is five and says it was not read', () => {
  assert.deepEqual(P.promoScaleOf(''), { max: 5, source: 'default' });
  assert.deepEqual(P.promoScaleOf(null), { max: 5, source: 'default' });
  assert.deepEqual(P.promoScaleOf(undefined), { max: 5, source: 'default' });
  assert.deepEqual(P.promoScaleOf('   '), { max: 5, source: 'default' });
  assert.deepEqual(P.promoScaleOf('7'), { max: 7, source: 'saved' });
  assert.deepEqual(P.promoScaleOf(' 10 '), { max: 10, source: 'saved' });
  assert.deepEqual(P.promoScaleOf('2'), { max: 2, source: 'saved' });
  assert.deepEqual(P.promoScaleOf(3), { max: 3, source: 'saved' });
  for (const bad of ['1', '0', '11', '100', '5.5', '-3', 'five', '7%', '1e1', '0x7']) assert.deepEqual(P.promoScaleOf(bad), { max: 5, source: 'invalid' }, bad);
  assert.doesNotThrow(() => P.promoScaleOf({}));
});

test('PROMOROLESCHOSEN: each role named must be one the book knows; the known spelling is kept, a role twice is one; at least one, at most twelve', () => {
  const known = ['ADMIN', 'MANAGER', 'CREDIT ANALYST', 'HR'];
  assert.deepEqual(P.promoRolesChosen(['credit  analyst', 'Manager', 'MANAGER'], known), { roles: ['CREDIT ANALYST', 'MANAGER'] });
  assert.match(P.promoRolesChosen(['Janitor'], known).why, /"Janitor" haupo tena.*"Janitor" is no longer on Roles & access/s, 'an unknown role is named and refused');
  assert.match(P.promoRolesChosen([], known).why, /angalau wadhifa mmoja.*at least one role/s);
  assert.match(P.promoRolesChosen(['', '  ', null], known).why, /at least one role/, 'blanks are nothing');
  assert.match(P.promoRolesChosen('MANAGER', known).why, /at least one role/, 'a string where a list belongs is nothing');
  assert.match(P.promoRolesChosen(null, known).why, /at least one role/);
  assert.match(P.promoRolesChosen(['MANAGER'], null).why, /no longer on Roles & access/, 'nothing known: nothing can be asked');
  const many = Array.from({ length: 13 }, (_, i) => 'ROLE ' + i);
  assert.match(P.promoRolesChosen(many, many).why, /Too many roles: 12 or fewer/);
  assert.equal(P.promoRolesChosen(many.slice(0, 12), many).roles.length, 12);
  const long = P.promoRolesChosen(['x'.repeat(300)], known).why;
  assert.ok(long.length < 220, 'an absurd role is not echoed whole');
});

test('PROMORATINGOF, PROMOOUTCOMEOF, PROMOOPENPROBLEM, PROMOTEXT: a whole number from 1 to the scale; one of four words; a person is chosen; a note is one line', () => {
  assert.deepEqual(P.promoRatingOf('4', 5), { rating: 4 });
  assert.deepEqual(P.promoRatingOf(1, 5), { rating: 1 });
  assert.deepEqual(P.promoRatingOf(' 5 ', 5), { rating: 5 });
  assert.deepEqual(P.promoRatingOf(10, 10), { rating: 10 });
  for (const bad of [0, 6, '3.5', 'x', '', null, undefined, -1, '1e0', '04x', {}, [], '0']) assert.match(P.promoRatingOf(bad, 5).why, /whole number from 1 to 5/, String(bad));
  assert.match(P.promoRatingOf(4, 3).why, /from 1 to 3/, 'the case\'s own scale is the limit');
  assert.equal(P.promoOutcomeOf('recommended'), 'recommended');
  assert.equal(P.promoOutcomeOf(' Not_Yet '), 'not_yet');
  for (const bad of ['', 'promoted', 'yes', null, undefined, 'recommended;', {}]) assert.equal(P.promoOutcomeOf(bad), '', String(bad));
  assert.match(P.promoOpenProblem({ key: '' }), /Chagua mtu.*Choose a person from HR/s);
  assert.match(P.promoOpenProblem({ key: '  ' }), /Choose a person/);
  assert.match(P.promoOpenProblem({ key: null }), /Choose a person/);
  assert.equal(P.promoOpenProblem({ key: 'S1' }), null);
  assert.equal(P.promoText('  a \n  few\twords  ', 400), 'a few words');
  assert.equal(P.promoText('w'.repeat(500), 400).length, 400);
  assert.equal(P.promoText(null), '');
});

test('PROMOSAMENAME, PROMORATERKEY, PROMOASKEDOF: a person is the one a case is about by name (blanks and case aside); the key is role and name, never the code; open, the role, not oneself', () => {
  assert.equal(P.promoSameName(' asha  ali ', 'ASHA ALI'), true);
  assert.equal(P.promoSameName('ASHA ALI', 'ASHA A.'), false);
  assert.equal(P.promoSameName('', ''), false, 'nobody is nobody');
  assert.equal(P.promoSameName(null, undefined), false);
  assert.equal(P.promoRaterKey({ role: 'Credit  Analyst', name: 'cara credit', code: 'ZQ-SECRET' }), 'CREDIT ANALYST|CARA CREDIT');
  assert.ok(!P.promoRaterKey(CREDIT).includes(CREDIT.code), 'the access code is never in the key');
  const c = kase({ roles: ['CREDIT ANALYST', 'manager'] });
  assert.equal(P.promoAskedOf(c, CREDIT), true);
  assert.equal(P.promoAskedOf(c, MANAGER), true, 'a role is read in any case');
  assert.equal(P.promoAskedOf(c, HR), false, 'a role that is not asked');
  assert.equal(P.promoAskedOf({ ...c, staff_name: 'cara  credit' }, CREDIT), false, 'not the person it is about');
  assert.equal(P.promoAskedOf({ ...c, status: 'closed' }, CREDIT), false, 'a closed case asks nobody');
  assert.equal(P.promoAskedOf({ ...c, status: undefined }, CREDIT), true, 'a row with no status is open, as the table\'s default says');
  assert.equal(P.promoAskedOf(null, CREDIT), false);
  assert.equal(P.promoAskedOf(c, null), false);
  assert.equal(P.promoAskedOf({ ...c, roles: null }, CREDIT), false);
});

test('PROMOSUMMARISE: how many, the plain mean to one decimal, the lowest and the highest, and the mean of each role; nothing is a nought', () => {
  const r = (role, rating) => ({ rater_role: role, rating });
  const s = P.promoSummarise([r('CREDIT ANALYST', 4), r('CREDIT ANALYST', 5), r('MANAGER', 3)]);
  assert.deepEqual(s, { count: 3, average: 4, lowest: 3, highest: 5, byRole: [{ role: 'CREDIT ANALYST', count: 2, average: 4.5 }, { role: 'MANAGER', count: 1, average: 3 }] });
  assert.equal(P.promoSummarise([r('A', 4), r('A', 4), r('B', 5)]).average, 4.3, 'one decimal');
  assert.equal(P.promoSummarise([r('A', 1), r('A', 2)]).average, 1.5);
  assert.equal(P.promoSummarise([r('A', 2), r('A', 2), r('A', 3)]).average, 2.3, '2.333 rounds down');
  assert.equal(P.promoSummarise([r('A', 3), r('A', 3), r('A', 4)]).average, 3.3);
  assert.deepEqual(P.promoSummarise([]), { count: 0, average: null, lowest: null, highest: null, byRole: [] }, 'nobody has rated: the average is null, never 0');
  for (const bad of [null, undefined, 'x', {}, [null, undefined, {}, { rating: 'x' }]]) assert.deepEqual(P.promoSummarise(bad), { count: 0, average: null, lowest: null, highest: null, byRole: [] });
  assert.deepEqual(P.promoSummarise([{ rating: 4 }]).byRole, [{ role: '-', count: 1, average: 4 }], 'a rating with no role is told apart, not lost');
});

test('THE BELL\'S ITEM AND ITS MERGE: a case is one item; the promotion items are never cut by the older ones; the rest is the bell\'s own up to its limit; unseen is read as the bell reads it', () => {
  const c = kase({ id: caseId(901), staff_name: 'ASHA ALI', proposed_role: 'MANAGER', opened_by: 'THE ADMIN', created_at: '2026-12-21T07:00:00.000Z' });
  const it = P.promoBellItem(c);
  assert.deepEqual(Object.keys(it).sort(), ['at', 'by', 'id', 'kind', 'ref', 'team', 'what', 'who']);
  assert.equal(it.kind, 'promo');
  assert.equal(it.id, 'q' + c.id, 'its id rides after the letter q, so it can never collide with the bell\'s own c, f and p');
  assert.equal(it.ref, '', 'no customer: the bell\'s own customer tap is not for it');
  assert.equal(it.who, 'ASHA ALI');
  assert.match(it.what, /Toa au badilisha kiwango na maoni \(kupandishwa kuwa MANAGER\) \/ Give or change your rating and comment \(to be promoted to MANAGER\)/);
  assert.match(P.promoBellItem(kase({ proposed_role: null })).what, /^Toa au badilisha kiwango na maoni \/ Give or change your rating and comment$/);
  const own = n => ({ kind: 'comment', id: 'f' + n, ref: '1', team: 'KONGOWE', who: 'C', by: 'J', what: 'w', at: new Date(Date.parse('2026-12-20T00:00:00Z') + n * 60000).toISOString(), unseen: true });
  const bell = { items: Array.from({ length: 60 }, (_, i) => own(i)).reverse(), unseen: 60, seenAt: '', nextRepeatAt: null };
  assert.equal(P.promoBellMerge(bell, []), bell, 'with no promotion item the answer is the bell\'s own, untouched');
  assert.equal(P.promoBellMerge(bell, null), bell);
  const two = P.promoBellMerge(bell, [P.promoBellItem(c), P.promoBellItem(kase({ id: caseId(902), created_at: '2026-12-19T00:00:00.000Z' }))]);
  assert.equal(two.items.length, 60, 'the bell\'s limit holds');
  assert.equal(two.items.filter(x => x.kind === 'promo').length, 2, 'both cases are on it, and the oldest comments went instead');
  assert.equal(two.items[0].kind, 'promo', 'newest first');
  assert.equal(two.unseen, 60);
  assert.equal(two.nextRepeatAt, null, 'what the merge does not know is carried');
  const many = P.promoBellMerge(bell, Array.from({ length: 30 }, (_, i) => P.promoBellItem(kase({ id: caseId(950 + i), created_at: '2026-12-21T0' + (i % 10) + ':00:00.000Z' }))));
  assert.equal(many.items.filter(x => x.kind === 'promo').length, P.PROMO_BELL_MAX, 'at most ten promotion items');
  assert.equal(many.items.length, 60);
  const seen = P.promoBellMerge({ ...bell, seenAt: '2026-12-21T06:00:00.000Z' }, [P.promoBellItem(c)]);
  assert.equal(seen.items[0].unseen, true, 'opened at 07:00, the person looked at 06:00');
  assert.equal(seen.unseen, 1, 'only the newer one: the comments of yesterday were seen');
  assert.equal(P.promoBellMerge({ ...bell, seenAt: '2026-12-21T08:00:00.000Z' }, [P.promoBellItem(c)]).items[0].unseen, false);
  assert.deepEqual(P.promoBellMerge({ items: [], unseen: 0, seenAt: '' }, [P.promoBellItem(c)]).items.length, 1, 'an empty bell with a case on it');
});

test('THE RATINGS TABLE HAS NO `id`: it is paged on its own two-column key, so no read of it is ever sent an order the database cannot give', () => {
  assert.deepEqual(PAGE_KEY.promotion_ratings, ['case_id', 'rater_key']);
  assert.equal(PAGE_KEY.promotion_cases, undefined, 'the cases table has its own id');
});

/* ---------------- OPEN a case ---------------- */

test('OPEN: one person from HR\'s registry, the roles asked, the role proposed and a note; the case is kept as it was asked and nothing else in the book moves', async () => {
  const db = mk();
  const before = snap(db, BEYOND);
  const r = await open(db, ADMIN, { proposed: 'manager', note: '  Strong   on\n recovery  ' });
  assert.equal(r.again, false);
  assert.equal(r.name, 'ASHA ALI');
  assert.equal(r.roles, 2);
  assert.equal(r.scaleMax, 5);
  assert.equal(cases(db).length, 1);
  const c = cases(db)[0];
  assert.equal(c.id, r.id);
  assert.deepEqual({ staff_id: c.staff_id, staff_name: c.staff_name, staff_role: c.staff_role, zone: c.zone, proposed_role: c.proposed_role, roles: c.roles, scale_max: c.scale_max, note: c.note,
    opened_by: c.opened_by, opened_role: c.opened_role, status: c.status },
  { staff_id: 'S1', staff_name: 'ASHA ALI', staff_role: 'Field Officer - KONGOWE', zone: 'DAR EAST', proposed_role: 'MANAGER', roles: ['CREDIT ANALYST', 'MANAGER'], scale_max: 5, note: 'Strong on recovery',
    opened_by: 'THE ADMIN', opened_role: 'ADMIN', status: 'open' });
  assert.equal(c.outcome ?? null, null);
  assert.equal(ratings(db).length, 0, 'nobody has rated');
  assert.equal(snap(db, BEYOND), before, 'no team, code, registry row, role or setting moved');
  assert.ok(!JSON.stringify(c).includes(ADMIN.code), 'the opener\'s access code is never kept');
});

test('OPEN: the scale is the Settings row\'s at the moment of opening and is kept on the case; a row nobody can read is five', async () => {
  const seven = mk({ settings: [setting('PROMOTION_SCALE', '7')] });
  assert.equal((await open(seven, ADMIN)).scaleMax, 7);
  assert.equal(cases(seven)[0].scale_max, 7);
  const bad = mk({ settings: [setting('PROMOTION_SCALE', 'many')] });
  await open(bad, ADMIN);
  assert.equal(cases(bad)[0].scale_max, 5);
  const none = mk();
  await open(none, ADMIN);
  assert.equal(cases(none)[0].scale_max, 5);
  const list = await call(mk({ settings: [setting('PROMOTION_SCALE', '3')], promotion_cases: [kase({ scale_max: 9 })] }), ADMIN, 'promoAdminList');
  assert.equal(list.scale.max, 3, 'a case opened now would be rated on three');
  assert.equal(list.cases[0].scaleMax, 9, 'the case that was opened on nine stays on nine');
});

test('OPEN: ONE PRESS OF SAVE IS ONE CASE; a second person at the same moment and a second case for a person still open are refused; a closed case lets a new one begin', async () => {
  const db = mk();
  const a = await open(db, ADMIN, { sid: 'press-A' });
  const b = await open(db, ADMIN, { sid: 'press-A' });
  assert.equal(b.id, a.id, 'the same submission is the same case');
  assert.equal(b.again, true);
  assert.equal(cases(db).length, 1);
  await refused(open(db, ADMIN, { sid: 'press-B' }), 400, /tayari ana kesi iliyo wazi.*already has an open case/s);
  await refused(open(db, GMO, { sid: 'press-C' }), 400, /already has an open case/);
  assert.equal(cases(db).length, 1);
  await close(db, ADMIN, a, 'no');
  const again = await open(db, ADMIN, { sid: 'press-B' });
  assert.notEqual(again.id, a.id);
  assert.equal(cases(db).length, 2, 'the closed case stays, and a new one is begun');
  assert.deepEqual(cases(db).map(c => c.status).sort(), ['closed', 'open']);
  const another = await open(db, ADMIN, { key: 'S2', sid: 'press-A' });
  assert.notEqual(another.id, a.id, 'the same number for another person is another case: the id is made from the opener and the number, and a second person has none open');
});

test('OPEN: a press with no submission number is a case of its own (never a shared id)', async () => {
  const db = mk();
  const a = await call(db, ADMIN, 'promoAdminOpen', { key: 'S1', roles: ['MANAGER'] });
  assert.match(a.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  await close(db, ADMIN, { id: a.id }, 'withdrawn');
  const b = await call(db, ADMIN, 'promoAdminOpen', { key: 'S1', roles: ['MANAGER'] });
  assert.notEqual(a.id, b.id);
});

test('OPEN: every refusal says why and writes nothing', async () => {
  const db = mk({ promotion_cases: [kase({ staff_id: 'S2', staff_name: 'BAKARI JUMA' })] });
  const before = snap(db, ['promotion_cases', 'promotion_ratings', ...BEYOND]);
  await refused(call(db, ADMIN, 'promoAdminOpen', { roles: ['MANAGER'] }), 400, /Chagua mtu.*Choose a person from HR/s);
  await refused(call(db, ADMIN, 'promoAdminOpen', { key: '  ', roles: ['MANAGER'] }), 400, /Choose a person/);
  await refused(open(db, ADMIN, { roles: [] }), 400, /at least one role/);
  await refused(open(db, ADMIN, { roles: 'MANAGER' }), 400, /at least one role/);
  await refused(open(db, ADMIN, { roles: ['JANITOR'] }), 400, /"JANITOR" is no longer on Roles & access/);
  await refused(open(db, ADMIN, { roles: Array.from({ length: 13 }, (_, i) => 'R' + i) }), 400, /is no longer on Roles & access/, 'an unknown role is named before the count');
  await refused(open(db, ADMIN, { proposed: 'Chief Janitor' }), 400, /"Chief Janitor" haupo kwenye Nafasi na ruhusa.*is not on Roles & access/s);
  await refused(open(db, ADMIN, { key: 'NOBODY' }), 400, /hayuko tena kwenye rejista.*no longer in the registry/s);
  await refused(open(db, ADMIN, { key: 'S5' }), 400, /yuko Inactive.*is Inactive/s);
  await refused(open(db, ADMIN, { key: 'S2' }), 400, /already has an open case/);
  assert.equal(snap(db, ['promotion_cases', 'promotion_ratings', ...BEYOND]), before, 'not a row was written');
});

test('OPEN: a person cannot put themselves forward: not by the name (blanks and case aside), and not by the staff ID linked to their access code under another spelling', async () => {
  const self = { ...GMO, name: ' grace  gmo ' };
  const db = mk();
  await refused(open(db, self, { key: 'S8' }), 403, /Huwezi kujiweka mbele mwenyewe.*cannot put yourself forward/s);
  const linked = { code: 'ZQ-SELF-0001', name: 'MUSA M.', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['hopeadmin'] };
  const db2 = mk({ access_codes: [...CODES(), { code: linked.code, name: linked.name, role: linked.role, teams: linked.teams, tabs: linked.tabs, staff_id: 'S6' }] });
  await refused(open(db2, linked, { key: 'S6' }), 403, /cannot put yourself forward/);
  assert.equal(cases(db).length + cases(db2).length, 0);
  const ok = await open(db2, linked, { key: 'S1' });
  assert.equal(ok.name, 'ASHA ALI', 'the same person may put anybody else forward');
  const noColumn = mk();
  const failing = () => { const q = new Proxy({}, { get: (_, p) => (p === 'then' ? ok2 => Promise.resolve({ data: null, error: { message: 'column access_codes.staff_id does not exist' } }).then(ok2) : () => q) }); return q; };
  const from = noColumn.from.bind(noColumn);
  noColumn.from = n => { const q = from(n); if (n === 'access_codes') { const sel = q.select.bind(q); q.select = cols => (/staff_id/.test(String(cols)) ? failing() : sel(cols)); } return q; };
  assert.equal((await open(noColumn, GMO, { key: 'S1' })).name, 'ASHA ALI', 'a book with no staff ID column (RUN-ME-114 not run) still opens a case: the name check stands');
});

test('REACH: the advance desk\'s own zone rule; a person of another zone, or with no zone, is out of reach of a zoned code; the admin and a code over every team reach every zone', async () => {
  const db = mk();
  await refused(open(db, GMO, { key: 'S3', sid: 'z1' }), 403, /do not have access to zone DAR WEST/);
  await refused(open(db, GMO, { key: 'S9', sid: 'z2' }), 403, /do not have access to zone —/);
  assert.equal(cases(db).length, 0);
  assert.equal((await open(db, GMO, { key: 'S2', sid: 'z3' })).name, 'BAKARI JUMA');
  assert.equal((await open(db, GMO_W, { key: 'S3', sid: 'z4' })).name, 'CHRISTINA MOSHI');
  assert.equal((await open(db, WIDE, { key: 'S9', sid: 'z5' })).name, 'HANNA NOZONE', 'a code over every team reaches a person who has no zone');
  assert.equal((await open(db, ADMIN, { key: 'S4', sid: 'z6' })).name, 'DAUDI KIMARO');
  assert.equal(cases(db).find(c => c.staff_id === 'S9').zone, null, 'a person with no zone is kept with none');
  await refused(open(db, NOZONER, { key: 'S1', sid: 'z7' }), 403, /Timu zako hazina zone.*carry no zone/s);
});

/* ---------------- the LIST and the DETAIL ---------------- */

test('THE LIST (empty book): ready, the roles Roles & access knows, the scale, and a form the admin may use', async () => {
  const r = await call(mk(), ADMIN, 'promoAdminList');
  assert.equal(r.ready, true);
  assert.equal(r.note, null);
  assert.equal(r.canWrite, true);
  assert.deepEqual(r.scale, { max: 5, source: 'default' });
  assert.ok(['ADMIN', 'CREDIT ANALYST', 'MANAGER', 'GMO', 'HR', 'FIELD OFFICER', 'PMO'].every(x => r.roles.includes(x)), 'the roles of the roles table, of the codes, and the two always listed: ' + r.roles);
  assert.ok(r.roles.every(x => x === x.toUpperCase()));
  assert.ok(!r.roles.includes('SIMU IMEPOTEA'), 'the mark of a lost phone is not a role');
  assert.deepEqual([r.rolesMax, r.noteMax, r.commentMax, r.keepDays, r.shown], [12, 400, 400, 180, 60]);
  assert.deepEqual([r.cases, r.open, r.cut, r.noZone], [[], 0, 0, false]);
});

test('THE LIST: the open cases first (newest first), then the closed ones of the last 180 days (the latest closed first), with how many rated and the average, the lowest and the highest', async () => {
  const a = kase({ staff_id: 'S1', staff_name: 'ASHA ALI', created_at: iso(NOW - 5 * DAY) });
  const b = kase({ staff_id: 'S2', staff_name: 'BAKARI JUMA', created_at: iso(NOW - DAY) });
  const c = kase({ staff_id: 'S3', staff_name: 'CHRISTINA MOSHI', zone: 'DAR WEST', created_at: iso(NOW - 40 * DAY), status: 'closed', outcome: 'recommended', outcome_note: 'Agreed', closed_by: 'THE ADMIN', closed_at: iso(NOW - 10 * DAY) });
  const d = kase({ staff_id: 'S4', staff_name: 'DAUDI KIMARO', created_at: iso(NOW - 300 * DAY), status: 'closed', outcome: 'no', closed_by: 'THE ADMIN', closed_at: iso(NOW - 200 * DAY) });
  const e = kase({ staff_id: 'S6', staff_name: 'MUSA MANAGER', created_at: iso(NOW - 50 * DAY), status: 'closed', outcome: 'not_yet', closed_by: 'THE ADMIN', closed_at: iso(NOW - 2 * DAY) });
  const db = mk({ promotion_cases: [a, b, c, d, e], promotion_ratings: [rated(a, CREDIT, 4), rated(a, CREDIT2, 5), rated(a, MANAGER, 3), rated(c, CREDIT, 2), rated(b, HR, 5), rated(d, CREDIT, 1)] });
  const r = await call(db, ADMIN, 'promoAdminList');
  assert.deepEqual(r.cases.map(x => x.name), ['BAKARI JUMA', 'ASHA ALI', 'MUSA MANAGER', 'CHRISTINA MOSHI'], 'open (newest first), then closed (latest closed first); the one closed 200 days ago is left out');
  assert.equal(r.open, 2);
  assert.equal(r.cut, 0);
  const x = r.cases.find(y => y.name === 'ASHA ALI');
  assert.deepEqual([x.count, x.average, x.lowest, x.highest], [3, 4, 3, 5]);
  assert.deepEqual(r.cases.find(y => y.name === 'BAKARI JUMA').average, 5);
  const closed = r.cases.find(y => y.name === 'CHRISTINA MOSHI');
  assert.deepEqual([closed.status, closed.outcome, closed.outcomeNote, closed.closedBy, closed.count, closed.average], ['closed', 'recommended', 'Agreed', 'THE ADMIN', 1, 2]);
  assert.deepEqual(r.cases.find(y => y.name === 'MUSA MANAGER'), { ...r.cases.find(y => y.name === 'MUSA MANAGER'), count: 0, average: null, lowest: null, highest: null }, 'a case nobody rated has no average, never a nought');
  assert.deepEqual(Object.keys(x).sort(), ['average', 'by', 'byRole', 'closedAt', 'closedBy', 'count', 'created_at', 'highest', 'id', 'key', 'lowest', 'name', 'note', 'outcome', 'outcomeNote', 'proposed', 'role', 'roles', 'scaleMax', 'status', 'zone']);
  assert.ok(!('rater_key' in x) && !JSON.stringify(r).includes('rater_key') && !JSON.stringify(r).includes('CARA CREDIT'), 'the list carries no rater\'s name or key: the detail does');
});

test('THE LIST: sixty cases at most, the rest counted; a person with a case of 40 ratings still reads one trip for the ratings', async () => {
  const many = Array.from({ length: 65 }, (_, i) => kase({ staff_id: 'X' + i, staff_name: 'PERSON ' + i, created_at: iso(NOW - (i + 1) * 3600000) }));
  const db = mk({ promotion_cases: many, promotion_ratings: [rated(many[0], CREDIT, 5)] });
  const names = watch(db);
  const r = await call(db, ADMIN, 'promoAdminList');
  assert.equal(r.cases.length, 60);
  assert.equal(r.cut, 5);
  assert.equal(r.open, 65);
  assert.equal(r.cases[0].name, 'PERSON 0');
  assert.equal(names.filter(n => n === 'promotion_ratings').length, 1, 'the ratings of the cases shown are one read');
  assert.equal(names.filter(n => n === 'promotion_cases').length, 2, 'the open cases and the closed ones: two reads');
});

test('THE LIST: REACH is the database\'s, not the page\'s: a zoned code reads the cases of its zones only; a code with no zone is told so and reads none; a view-only code reads and is handed no button', async () => {
  const east = kase({ staff_id: 'S1', zone: 'DAR EAST' });
  const west = kase({ staff_id: 'S3', staff_name: 'CHRISTINA MOSHI', zone: 'DAR WEST' });
  const none = kase({ staff_id: 'S9', staff_name: 'HANNA NOZONE', zone: null });
  const db = mk({ promotion_cases: [east, west, none] });
  assert.deepEqual((await call(db, GMO, 'promoAdminList')).cases.map(c => c.name), ['ASHA ALI']);
  assert.deepEqual((await call(db, GMO_W, 'promoAdminList')).cases.map(c => c.name), ['CHRISTINA MOSHI']);
  assert.equal((await call(db, WIDE, 'promoAdminList')).cases.length, 3);
  assert.equal((await call(db, ADMIN, 'promoAdminList')).cases.length, 3);
  const nz = await call(db, NOZONER, 'promoAdminList');
  assert.equal(nz.noZone, true);
  assert.equal(nz.canWrite, false);
  assert.deepEqual(nz.cases, []);
  assert.match(nz.note, /Timu zako hazina zone.*carry no zone/s);
  const v = await call(db, VIEW, 'promoAdminList');
  assert.equal(v.canWrite, false, 'a view-only code is handed no button');
  assert.equal(v.cases.length, 3, 'but it reads the list');
});

test('THE LIST WHEN RUN-ME-129 HAS NOT BEEN RUN: ready is false, the file is named, nothing throws and nothing is a nought', async () => {
  const db = mk({}, { missingTables: ['promotion_cases', 'promotion_ratings'] });
  const r = await call(db, ADMIN, 'promoAdminList');
  assert.equal(r.ready, false);
  assert.equal(r.canWrite, false);
  assert.match(r.note, /RUN-ME-129-promotion-cases\.sql/);
  assert.match(r.note, /bado hayapo.*not there yet/s);
  assert.deepEqual(r.cases, []);
  assert.ok(r.roles.length > 0, 'the form still knows the roles');
});

test('THE DETAIL: every rating with the name and role of who gave it and the comment, the mean of each role, and the case as the list shows it', async () => {
  const c = kase({});
  const db = mk({ promotion_cases: [c, kase({ staff_id: 'S2', staff_name: 'BAKARI JUMA' })], promotion_ratings: [rated(c, CREDIT2, 5, 'Ready now'), rated(c, CREDIT, 4, 'Needs a team first'), rated(c, MANAGER, 3), rated(kase({ id: caseId(5000) }), HR, 1, 'another case')] });
  const r = await call(db, GMO, 'promoAdminDetail', { key: c.id });
  assert.equal(r.ready, true);
  assert.equal(r.canWrite, true);
  assert.equal(r.case.id, c.id);
  assert.deepEqual([r.case.count, r.case.average, r.case.lowest, r.case.highest], [3, 4, 3, 5]);
  assert.deepEqual(r.ratings.map(x => [x.role, x.name, x.rating, x.comment]), [['CREDIT ANALYST', 'CARA CREDIT', 4, 'Needs a team first'], ['CREDIT ANALYST', 'CHARLES CREDIT', 5, 'Ready now'], ['MANAGER', 'MUSA MANAGER', 3, '']],
    'by role, then by name; the other case\'s rating is not here');
  assert.deepEqual(r.byRole, [{ role: 'CREDIT ANALYST', count: 2, average: 4.5 }, { role: 'MANAGER', count: 1, average: 3 }]);
  assert.ok(!JSON.stringify(r).includes('rater_key'));
  assert.equal((await call(db, VIEW, 'promoAdminDetail', { key: c.id })).canWrite, false);
});

test('THE DETAIL: a case that is not there, an id that is not one, a case out of reach and a book without the tables each say so', async () => {
  const c = kase({ zone: 'DAR WEST', staff_id: 'S3', staff_name: 'CHRISTINA MOSHI' });
  const db = mk({ promotion_cases: [c] });
  await refused(call(db, ADMIN, 'promoAdminDetail', {}), 400, /Kesi hiyo haipo.*not there/s);
  await refused(call(db, ADMIN, 'promoAdminDetail', { key: 'not-an-id' }), 400, /not there/);
  await refused(call(db, ADMIN, 'promoAdminDetail', { key: caseId(4040) }), 400, /not there/);
  await refused(call(db, GMO, 'promoAdminDetail', { key: c.id }), 403, /do not have access to zone DAR WEST/);
  await refused(call(db, NOZONER, 'promoAdminDetail', { key: c.id }), 403, /carry no zone/);
  assert.equal((await call(db, GMO_W, 'promoAdminDetail', { key: c.id })).case.name, 'CHRISTINA MOSHI');
  await refused(call(mk({}, { missingTables: ['promotion_cases', 'promotion_ratings'] }), ADMIN, 'promoAdminDetail', { key: c.id }), 400, /RUN-ME-129/);
});

/* ---------------- RATE ---------------- */

test('RATE: an asked person gives a whole number and a comment; it is kept under their role and name and never their access code', async () => {
  const c = kase({});
  const db = mk({ promotion_cases: [c] });
  const before = snap(db, BEYOND);
  const r = await rate(db, CREDIT, c, 4, { comment: '  Reliable \n and   quick ' });
  assert.deepEqual(r, { id: c.id, rating: 4 });
  assert.equal(ratings(db).length, 1);
  const x = ratings(db)[0];
  assert.deepEqual({ case_id: x.case_id, rater_key: x.rater_key, rater_name: x.rater_name, rater_role: x.rater_role, rating: x.rating, comment: x.comment },
    { case_id: c.id, rater_key: 'CREDIT ANALYST|CARA CREDIT', rater_name: 'CARA CREDIT', rater_role: 'CREDIT ANALYST', rating: 4, comment: 'Reliable and quick' });
  assert.equal(x.rated_at, iso(NOW), 'stamped with the moment');
  assert.ok(!JSON.stringify(x).includes(CREDIT.code), 'the access code is never kept');
  assert.equal(snap(db, BEYOND), before);
  assert.equal(cases(db)[0].status, 'open', 'a rating closes nothing');
});

test('RATE: a person may change their rating while the case is open; it is one row, the later rating wins, what was written stays and is added to, and nobody else\'s rating moves', async () => {
  const c = kase({});
  const db = mk({ promotion_cases: [c] });
  await rate(db, CREDIT, c, 2, { comment: 'First thought' });
  await rate(db, CREDIT2, c, 5, { comment: 'Other' });
  await call(db, CREDIT, 'promoRate', { key: c.id, rating: 4, comment: 'Second thought' }, NOW + 60000);
  const mine = ratings(db).filter(r => r.rater_name === 'CARA CREDIT');
  assert.equal(mine.length, 1, 'one rating a person for a case');
  assert.deepEqual([mine[0].rating, mine[0].comment, mine[0].rated_at], [4, 'First thought \u00b7 2026-12-21: Second thought', iso(NOW + 60000)]);
  assert.deepEqual(ratings(db).filter(r => r.rater_name === 'CHARLES CREDIT').map(r => [r.rating, r.comment]), [[5, 'Other']]);
  const r = await call(db, ADMIN, 'promoAdminDetail', { key: c.id });
  assert.equal(r.case.average, 4.5);
  const clear = await call(db, CREDIT, 'promoRate', { key: c.id, rating: 3 }, NOW + 90000);
  assert.equal(clear.rating, 3);
  assert.equal(ratings(db).find(x => x.rater_name === 'CARA CREDIT').comment, 'First thought \u00b7 2026-12-21: Second thought', 'a rating with no comment takes nothing away');
});

test('RATE: the rating is a whole number from 1 to THIS CASE\'S scale; the comment is cut at 400 characters', async () => {
  const c3 = kase({ scale_max: 3 });
  const db = mk({ promotion_cases: [c3] });
  for (const bad of [0, 4, '2.5', 'x', '', null, -1]) await refused(rate(db, CREDIT, c3, bad), 400, /whole number from 1 to 3/);
  assert.equal(ratings(db).length, 0);
  await rate(db, CREDIT, c3, 3, { comment: 'w'.repeat(900) });
  assert.equal(ratings(db)[0].comment.length, 400);
  const c10 = kase({ scale_max: 10, staff_id: 'S2', staff_name: 'BAKARI JUMA' });
  const db2 = mk({ promotion_cases: [c10] });
  await rate(db2, CREDIT, c10, 10);
  assert.equal(ratings(db2)[0].rating, 10);
});

test('RATE: only an asked role, never the person it is about, never a closed or missing case; every refusal writes nothing', async () => {
  const c = kase({ roles: ['CREDIT ANALYST', 'MANAGER'] });
  const closed = kase({ staff_id: 'S2', staff_name: 'BAKARI JUMA', status: 'closed', outcome: 'no', closed_by: 'THE ADMIN', closed_at: iso(NOW - DAY) });
  const db = mk({ promotion_cases: [c, closed] });
  const before = snap(db, ['promotion_ratings', 'promotion_cases', ...BEYOND]);
  await refused(rate(db, HR, c, 4), 403, /haikuombwa kwa wadhifa wako.*not asked of your role/s);
  await refused(rate(db, OTHERTAB, c, 4), 403, /not asked of your role/, 'a PMO is not asked either');
  await refused(rate(db, CREDIT, closed, 4), 400, /imefungwa.*closed.*Haipokei tena viwango.*takes no more ratings/s);
  await refused(call(db, CREDIT, 'promoRate', { key: caseId(7777), rating: 3 }), 400, /Kesi hiyo haipo.*not there/s);
  await refused(call(db, CREDIT, 'promoRate', { key: 'nonsense', rating: 3 }), 400, /not there/);
  await refused(call(db, CREDIT, 'promoRate', { rating: 3 }), 400, /not there/);
  assert.equal(snap(db, ['promotion_ratings', 'promotion_cases', ...BEYOND]), before);
});

test('RATE: the person a case is about never rates it: by the name on the code, and by the staff ID linked to the code under another spelling', async () => {
  const c = kase({ staff_id: 'S4', staff_name: 'DAUDI KIMARO', roles: ['CREDIT ANALYST', 'MANAGER'] });
  const db = mk({ promotion_cases: [c] });
  await refused(rate(db, DAUDI, c, 5), 403, /Huwezi kujipa kiwango mwenyewe.*cannot rate yourself/s);
  const asha = kase({ staff_id: 'S1', staff_name: 'ASHA ALI', roles: ['MANAGER'] });
  const db2 = mk({ promotion_cases: [asha] });
  await refused(rate(db2, LINKED, asha, 5), 403, /cannot rate yourself/);
  assert.equal(ratings(db).length + ratings(db2).length, 0);
  assert.equal((await rate(db2, MANAGER, asha, 5)).rating, 5, 'a colleague of the same role rates');
});

test('RATE: the person a case is about is refused by NAME ALONE when their code carries no staff ID, whatever the capitals and the blanks (the staff ID is a second wall, not the only one)', async () => {
  // MANAGER is made up as MUSA MANAGER with NO staff ID on the code (CODES() gives one only to LINKED and DAUDI): only the name can tell that this case is about them.
  assert.equal(CODES().find(x => x.code === MANAGER.code).staff_id, null, 'the made-up manager\'s code is linked to nobody');
  const c = kase({ staff_id: 'S9', staff_name: 'MUSA MANAGER', roles: ['MANAGER', 'CREDIT ANALYST'] });
  const db = mk({ promotion_cases: [c] });
  await refused(rate(db, MANAGER, c, 5), 403, /Huwezi kujipa kiwango mwenyewe.*cannot rate yourself/s);
  await refused(rate(db, { ...MANAGER, name: '  musa   manager ' }, c, 5), 403, /cannot rate yourself/);
  assert.equal(ratings(db).length, 0, 'nothing was kept');
  assert.equal((await rate(db, CREDIT, c, 4)).rating, 4, 'a colleague who is asked rates the same case');
});

test('RATE needs no tab at all (a role that is asked may hold none), but a person with no name on the code is turned away', async () => {
  const c = kase({});
  const db = mk({ promotion_cases: [c] });
  assert.deepEqual(CREDIT.tabs, []);
  assert.equal((await rate(db, CREDIT, c, 4)).rating, 4);
  await refused(call(db, { ...CREDIT2, name: '' }, 'promoRate', { key: c.id, rating: 3 }), 403, /Jina lako halionekani.*name is not there/s);
  assert.equal(ratings(db).length, 1);
});

test('RATE when RUN-ME-129 has not been run: a plain refusal naming the file; the asked person\'s read is a note and no cases', async () => {
  const db = mk({}, { missingTables: ['promotion_cases', 'promotion_ratings'] });
  await refused(call(db, CREDIT, 'promoRate', { key: caseId(1), rating: 3 }), 400, /RUN-ME-129-promotion-cases\.sql/);
  const r = await call(db, CREDIT, 'promoMine');
  assert.equal(r.ready, false);
  assert.equal(r.canRate, false);
  assert.match(r.note, /RUN-ME-129/);
  assert.deepEqual(r.cases, []);
});

/* ---------------- the asked person's own read ---------------- */

test('MINE: the open cases that ask my role and are not about me, with MY rating and nobody else\'s', async () => {
  const c = kase({ roles: ['CREDIT ANALYST'], note: 'Why: strong on recovery', proposed_role: 'MANAGER' });
  const other = kase({ staff_id: 'S2', staff_name: 'BAKARI JUMA', roles: ['MANAGER'] });
  const closed = kase({ staff_id: 'S6', staff_name: 'MUSA MANAGER', roles: ['CREDIT ANALYST'], status: 'closed', outcome: 'no', closed_at: iso(NOW - DAY), closed_by: 'THE ADMIN' });
  const about = kase({ staff_id: 'S4', staff_name: 'DAUDI KIMARO', roles: ['CREDIT ANALYST'] });
  const db = mk({ promotion_cases: [c, other, closed, about], promotion_ratings: [rated(c, CREDIT, 4, 'Mine'), rated(c, CREDIT2, 1, 'Not yours to read'), rated(other, MANAGER, 5)] });
  const r = await call(db, CREDIT, 'promoMine');
  assert.equal(r.ready, true);
  assert.equal(r.canRate, true);
  assert.deepEqual(r.cases.map(x => x.name), ['ASHA ALI', 'DAUDI KIMARO'], 'my role is asked on two open cases; the closed one and the one that asks managers are not here');
  const mine = r.cases[0];
  assert.deepEqual([mine.proposed, mine.note, mine.scaleMax, mine.mine && mine.mine.rating, mine.mine && mine.mine.comment], ['MANAGER', 'Why: strong on recovery', 5, 4, 'Mine']);
  assert.equal(r.cases[1].mine, null, 'I have not rated the second');
  const text = JSON.stringify(r);
  assert.ok(!text.includes('Not yours to read') && !text.includes('CHARLES CREDIT'), 'nobody else\'s rating or name is in my answer');
  assert.ok(!text.includes('average') && !text.includes('"count"'), 'no result is shown to the asked person');
  const d = await call(db, DAUDI, 'promoMine');
  assert.deepEqual(d.cases.map(x => x.name), ['ASHA ALI'], 'the case about me is never in my list, by name and by the staff ID on my code: a colleague\'s is');
  const asha = kase({ staff_id: 'S1', staff_name: 'ASHA ALI', roles: ['MANAGER'] });
  const linked = await call(mk({ promotion_cases: [asha] }), LINKED, 'promoMine');
  assert.deepEqual(linked.cases, [], 'by the staff ID linked to the code: a different spelling does not make them a stranger');
  assert.deepEqual((await call(mk({ promotion_cases: [asha] }), MANAGER, 'promoMine')).cases.map(x => x.name), ['ASHA ALI']);
  assert.deepEqual((await call(db, HR, 'promoMine')).cases, [], 'a role nobody asked');
});

test('MINE: a view-only code reads and cannot rate; a person with nothing asked gets an empty list and not an error', async () => {
  const c = kase({ roles: ['CREDIT ANALYST'] });
  const db = mk({ promotion_cases: [c] });
  const v = await call(db, VIEW_ASKED, 'promoMine');
  assert.equal(v.canRate, false);
  assert.equal(v.cases.length, 1);
  await refused(rate(db, VIEW_ASKED, c, 3), 403, /view-only/);
  assert.equal(ratings(db).length, 0);
  assert.deepEqual(await call(mk(), NOTAB, 'promoMine'), { ready: true, note: null, canRate: true, cases: [] });
});

/* ---------------- CLOSE ---------------- */

test('CLOSE: the four ways; who closed it and when and with what note are kept, the ratings stay, and a closed case takes no more ratings', async () => {
  for (const what of P.PROMO_OUTCOMES) {
    const c = kase({});
    const db = mk({ promotion_cases: [c], promotion_ratings: [rated(c, CREDIT, 4)] });
    const r = await close(db, GMO, c, what, { note: '  Because\n reasons ' });
    assert.deepEqual(r, { id: c.id, status: 'closed', outcome: what });
    const row = cases(db)[0];
    assert.deepEqual([row.status, row.outcome, row.outcome_note, row.closed_by, row.closed_at], ['closed', what, 'Because reasons', 'GRACE GMO', iso(NOW)]);
    assert.equal(ratings(db).length, 1, 'the ratings stay as they were');
    await refused(rate(db, CREDIT2, c, 3), 400, /closed/);
    await refused(close(db, GMO, c, what), 400, /imefungwa.*closed/s);
    assert.equal(cases(db)[0].closed_by, 'GRACE GMO', 'closed once: the first closing stands');
  }
});

test('CLOSE: a word that is not one of the four, a case that is not there, a case out of reach and a view-only code are refused and write nothing', async () => {
  const c = kase({ zone: 'DAR WEST', staff_id: 'S3', staff_name: 'CHRISTINA MOSHI' });
  const db = mk({ promotion_cases: [c] });
  const before = snap(db, ['promotion_cases', 'promotion_ratings']);
  await refused(close(db, ADMIN, c, 'promoted'), 400, /Chagua jinsi ya kufunga kesi.*Choose how to close/s);
  await refused(close(db, ADMIN, c, ''), 400, /Choose how to close/);
  await refused(call(db, ADMIN, 'promoAdminClose', { key: caseId(4040), what: 'no' }), 400, /not there/);
  await refused(call(db, ADMIN, 'promoAdminClose', { key: 'x', what: 'no' }), 400, /not there/);
  await refused(close(db, GMO, c, 'no'), 403, /do not have access to zone DAR WEST/);
  await refused(close(db, NOZONER, c, 'no'), 403, /carry no zone/);
  await refused(close(db, VIEW, c, 'no'), 403, /view-only/);
  await refused(close(db, CREDIT, c, 'no'), 403, /not open to your role/, 'a person who holds no Hope Admin tab cannot close a case');
  assert.equal(snap(db, ['promotion_cases', 'promotion_ratings']), before);
  assert.equal((await close(db, GMO_W, c, 'not_yet')).outcome, 'not_yet');
});

test('CLOSE: two presses at once close it once: the one that arrives second is told it is closed', async () => {
  const c = kase({});
  const db = mk({ promotion_cases: [c] });
  const results = await Promise.allSettled([close(db, ADMIN, c, 'recommended'), close(db, GMO, c, 'no')]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1, 'the guard on status makes it one');
  assert.equal(results.filter(r => r.status === 'rejected').length, 1);
  assert.equal(cases(db)[0].status, 'closed');
});

/* ---------------- THE BELL ---------------- */

const ring = (db, user, at = NOW) => call(db, user, 'notifications', {}, at);

test('THE BELL: a person whose role is asked finds an item for the case, new, on top; a person of another role, the person it is about, and a closed case give nothing', async () => {
  const c = kase({ roles: ['CREDIT ANALYST'], created_at: iso(NOW - 3600000), proposed_role: 'MANAGER', staff_name: 'ASHA ALI', staff_id: 'S1' });
  const db = mk({ promotion_cases: [c] });
  const b = await ring(db, CREDIT);
  const item = b.items.find(i => i.kind === 'promo');
  assert.ok(item, 'the asked person has the item');
  assert.deepEqual([item.id, item.who, item.by, item.ref, item.team, item.at, item.unseen], ['q' + c.id, 'ASHA ALI', 'THE ADMIN', '', '', c.created_at, true]);
  assert.match(item.what, /Toa au badilisha kiwango na maoni.*Give or change your rating and comment/s);
  assert.equal(b.unseen >= 1, true);
  assert.equal((await ring(db, HR)).items.filter(i => i.kind === 'promo').length, 0, 'a role nobody asked');
  const about = kase({ roles: ['CREDIT ANALYST'], staff_id: 'S4', staff_name: 'DAUDI KIMARO', created_at: iso(NOW - 7200000) });
  const db2 = mk({ promotion_cases: [about] });
  assert.equal((await ring(db2, DAUDI)).items.length, 0, 'the person it is about is not told');
  assert.equal((await ring(db2, CREDIT)).items.filter(i => i.kind === 'promo').length, 1);
  const done = mk({ promotion_cases: [{ ...c, status: 'closed', closed_at: iso(NOW) }] });
  assert.equal((await ring(done, CREDIT)).items.length, 0, 'a closed case is off the bell');
});

test('THE BELL: a person with no promotion case asked gets exactly the answer the bell always gave', async () => {
  const comp = { id: 'p1', ref: '111', team: 'KONGOWE', complainant: 'AMINA', details: 'hakupewa risiti', created_at: iso(NOW - 3600000), logged_by: 'DESK' };
  const plain = mk({ complaints: [comp] });
  const withCase = mk({ complaints: [comp], promotion_cases: [kase({ roles: ['MANAGER'] })] });
  const a = await ring(plain, CREDIT);
  const b = await ring(withCase, CREDIT);
  assert.deepEqual(b, a, 'a case asked of somebody else changes nothing for this person');
  assert.equal(a.items.length, 1);
});

test('THE BELL: an item is unseen until the person has looked since it was opened, as the bell\'s own items are', async () => {
  const c = kase({ roles: ['CREDIT ANALYST'], created_at: iso(NOW - 3600000) });
  const db = mk({ promotion_cases: [c], settings: [] });
  assert.equal((await ring(db, CREDIT)).items[0].unseen, true);
  await call(db, CREDIT, 'notifSeen', {}, NOW);
  const after = await ring(db, CREDIT, NOW + 1000);
  assert.equal(after.items.find(i => i.kind === 'promo').unseen, false, 'looked at: seen');
  assert.equal(after.unseen, 0);
  assert.equal((await ring(db, CREDIT2, NOW + 1000)).items[0].unseen, true, 'one person\'s looking marks nobody else\'s');
});

test('THE BELL COST: the open cases are ONE kept read for the whole process, fifteen seconds; a case opened or closed here is seen at once; the next minute asks again', async () => {
  const c = kase({ roles: ['CREDIT ANALYST'], created_at: iso(NOW - 3600000) });
  const db = mk({ promotion_cases: [c] });
  const names = watch(db);
  const reads = () => names.filter(n => n === 'promotion_cases').length;
  await ring(db, CREDIT);
  await ring(db, CREDIT2);
  await ring(db, MANAGER);
  assert.equal(reads(), 1, 'three people ringing read the cases once');
  await ring(db, CREDIT, NOW + 10000);
  assert.equal(reads(), 1, 'ten seconds later: still the kept read');
  await ring(db, CREDIT, NOW + 20000);
  assert.equal(reads(), 2, 'twenty seconds later: asked again');
  await close(db, ADMIN, c, 'no');
  const afterClose = await ring(db, CREDIT, NOW + 21000);
  assert.equal(afterClose.items.filter(i => i.kind === 'promo').length, 0, 'the closing dropped what was kept: the person who closed it sees it go at once');
  await call(db, ADMIN, 'promoAdminOpen', { key: 'S2', roles: ['CREDIT ANALYST'], sid: 'bell-1' }, NOW + 22000);
  const afterOpen = await ring(db, CREDIT, NOW + 23000);
  assert.equal(afterOpen.items.filter(i => i.kind === 'promo').length, 1, 'a case just opened is on the bell of the process that opened it at once');
});

test('THE BELL COST: the read of the open cases is CUT AT THE DATABASE: a hundred and thirty open cases bring a hundred rows, the newest, and the bell shows ten', async () => {
  const many = Array.from({ length: 130 }, (_, i) => kase({ staff_id: 'T' + i, staff_name: 'PERSON ' + i, roles: ['CREDIT ANALYST'], created_at: iso(NOW - (i + 1) * 60000) }));
  const db = mk({ promotion_cases: many });
  let rows = 0;
  const from = db.from.bind(db);
  const wrap = q => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { if (Array.isArray(r.data)) rows += r.data.length; return res(r); }, rej);
    const v = o[p];
    return typeof v === 'function' ? (...a) => { const out = v.apply(o, a); return out === o ? wrap(o) : out; } : v;
  } });
  db.from = n => (n === 'promotion_cases' ? wrap(from(n)) : from(n));
  const b = await ring(db, CREDIT);
  assert.equal(rows, 100, 'a hundred rows came off the database, not a hundred and thirty');
  const items = b.items.filter(i => i.kind === 'promo');
  assert.equal(items.length, P.PROMO_BELL_MAX, 'ten items on the bell');
  assert.deepEqual(items.map(i => i.id).sort(), many.slice(0, 10).map(c => 'q' + c.id).sort(), 'the ten newest cases');
});

test('THE BELL COST: a person who is not asked pays no read of their own, and a book without RUN-ME-129 costs one failed ask a quarter-minute, never an error', async () => {
  const db = mk({}, { missingTables: ['promotion_cases', 'promotion_ratings'] });
  const names = watch(db);
  const a = await ring(db, CREDIT);
  const b = await ring(db, CREDIT, NOW + 5000);
  assert.deepEqual(a.items, []);
  assert.deepEqual(b.items, []);
  assert.equal(names.filter(n => n === 'promotion_cases').length, 1, 'a table that is not there is a miss that is kept too, and it is one try, never the paged read\'s second plainer attempt');
  assert.equal(names.filter(n => n === 'promotion_ratings').length, 0, 'the bell never reads a rating');
});

test('THE BELL NEVER FAILS BECAUSE OF A PROMOTION CASE: any other failure of that read is a bell with no such item, and it is asked again at the next ring', async () => {
  const db = refusing(mk(), 'promotion_cases', 'connection reset by peer');
  const a = await ring(db, CREDIT);
  assert.deepEqual(a.items, []);
  const names = watch(db);
  await ring(db, CREDIT, NOW + 1000);
  assert.equal(names.filter(n => n === 'promotion_cases').length, 1, 'a failure is not remembered');
});

test('THE BELL: the portal\'s door only; the notification core and the phone\'s door know nothing of promotion', () => {
  const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  for (const f of ['api/_lib/notify.js', 'api/_lib/call-core.js', 'api/call.js', 'api/upload.js']) {
    const text = read(f);
    assert.ok(!/promotion_(cases|ratings)|promoMine|promoRate|promoAdmin|promoBell|promotion\.js|PROMO_/.test(text), f + ' knows nothing of promotion cases');
  }
});

/* ---------------- THE DOOR ---------------- */

test('THE DOOR: the six functions are registered; the three writes are on the audit list and the three reads are not; the record keeps the key and the outcome word and never a note, a comment or a rating', () => {
  for (const fn of SIX) assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is not registered');
  for (const fn of ['promoAdminOpen', 'promoAdminClose', 'promoRate']) assert.ok(AUDITED.has(fn), fn + ' writes and must be on the wall');
  for (const fn of ['promoAdminList', 'promoAdminDetail', 'promoMine']) assert.ok(!AUDITED.has(fn), fn + ' only reads');
  const open_ = String(subjectOf({ key: 'S1', roles: ['MANAGER'], proposed: 'MANAGER', note: 'a private note about her', sid: 'press-1' }));
  assert.match(open_, /S1/);
  assert.ok(!/private note/.test(open_) && !/press-1/.test(open_), 'free words are not kept in the record: ' + open_);
  const rate_ = String(subjectOf({ key: caseId(3), rating: 1, comment: 'a private comment about her' }));
  assert.ok(!/private comment/.test(rate_), 'a comment is not kept: ' + rate_);
  assert.ok(!/rating/i.test(rate_), 'the rating is not kept: ' + rate_);
});

test('THE DOOR: the admin\'s four functions need the Hope Admin tab; the two of the asked person need none; the admin holds the tab without a tick', async () => {
  for (const user of [NOTAB, OTHERTAB, CREDIT]) {
    await refused(call(mk(), user, 'promoAdminList'), 403, /not open to your role/);
    await refused(call(mk(), user, 'promoAdminDetail', { key: caseId(1) }), 403, /not open to your role/);
    await refused(call(mk(), user, 'promoAdminOpen', { key: 'S1', roles: ['MANAGER'] }), 403, /not open to your role/);
    await refused(call(mk(), user, 'promoAdminClose', { key: caseId(1), what: 'no' }), 403, /not open to your role/);
    assert.ok(Array.isArray((await call(mk(), user, 'promoMine')).cases), 'the asked side is open to every signed-in person');
  }
  assert.ok(Array.isArray((await call(mk(), { ...ADMIN, tabs: [] }, 'promoAdminList')).cases), 'admin: every tab, no list to type');
  assert.ok(Array.isArray((await call(mk(), GMO, 'promoAdminList')).cases));
});

test('THE DOOR: the person search the form uses (HR\'s own, dedStaffFind) is open to a holder of the Hope Admin tab, scoped to their reach, and carries no code', async () => {
  const db = mk();
  const r = await call(db, GMO, 'dedStaffFind', { q: 'asha' });
  assert.deepEqual(r.rows.map(x => x.name), ['ASHA ALI']);
  assert.deepEqual(Object.keys(r.rows[0]).sort(), ['active', 'id', 'name', 'role', 'zone']);
  assert.equal((await call(db, GMO, 'dedStaffFind', { q: 'christina' })).rows.length, 0, 'a person of another zone is not offered');
  await refused(call(db, NOTAB, 'dedStaffFind', { q: 'asha' }), 403, /not open to your role/);
  await refused(call(db, CREDIT, 'dedStaffFind', { q: 'asha' }), 403, /not open to your role/);
});

test('THE VIEW-ONLY WALL: a view-only code reads the card and is handed no form and no button; the three writes are refused and the book is byte for byte as it was', async () => {
  const c = kase({ roles: ['CREDIT ANALYST'] });
  const db = mk({ promotion_cases: [c] });
  const before = snap(db, ['promotion_cases', 'promotion_ratings', ...BEYOND, 'audit_log']);
  await refused(call(db, VIEW, 'promoAdminOpen', { key: 'S2', roles: ['MANAGER'], sid: 'v1' }), 403, /view-only/);
  await refused(call(db, VIEW, 'promoAdminClose', { key: c.id, what: 'no' }), 403, /view-only/);
  await refused(call(db, VIEW_ASKED, 'promoRate', { key: c.id, rating: 3 }), 403, /view-only/);
  assert.equal(snap(db, ['promotion_cases', 'promotion_ratings', ...BEYOND, 'audit_log']), before);
  const r = await call(db, VIEW, 'promoAdminList');
  assert.equal(r.canWrite, false);
  assert.equal(r.cases.length, 1, 'but it reads the list');
});

test('THE AUDIT RECORD of a write says who and when and which key, and never the words typed', async () => {
  const db = mk();
  const o = await open(db, ADMIN, { note: 'PRIVATE-NOTE-WORDS', sid: 'audit-1' });
  const c = cases(db)[0];
  await rate(db, CREDIT, c, 2, { comment: 'PRIVATE-COMMENT-WORDS' });
  await close(db, ADMIN, c, 'not_yet', { note: 'PRIVATE-CLOSING-WORDS' });
  const rows = db._dump('audit_log');
  const log = JSON.stringify(rows);
  assert.ok(rows.length >= 3, 'three writes, three records: ' + log);
  assert.deepEqual(rows.map(x => x.action).sort(), ['promoAdminClose', 'promoAdminOpen', 'promoRate']);
  for (const words of ['PRIVATE-NOTE-WORDS', 'PRIVATE-COMMENT-WORDS', 'PRIVATE-CLOSING-WORDS']) assert.ok(!log.includes(words), 'the record kept ' + words);
  assert.ok(rows.some(x => /S1/.test(String(x.subject))) && rows.some(x => String(x.subject).includes(o.id)), 'the record names the person and the case by key');
  assert.ok(rows.find(x => x.action === 'promoAdminClose').subject.includes('what=not_yet'), 'and the outcome, one of four fixed words');
  /* The log names who acted by the code they signed in with: that is its own, older design (handbook Part 207), shown only to the admin and masked for every other reader
     (auditWithoutCodes). What this workflow must not add is any OTHER code, a team code above all. */
  const others = JSON.stringify(rows.map(x => ({ ...x, actor_code: null })));
  for (const secret of SECRETS) assert.ok(!others.includes(secret), 'the record kept ' + secret);
});

test('NO ACCESS CODE AND NO TEAM CODE IS EVER IN AN ANSWER OF THIS WORKFLOW, whoever asks, and none is kept in a case or a rating', async () => {
  const c = kase({ roles: ['CREDIT ANALYST', 'MANAGER'] });
  const db = mk({ promotion_cases: [c], promotion_ratings: [rated(c, CREDIT, 4, 'ok')] });
  const seen = [];
  for (const user of [ADMIN, GMO, WIDE, VIEW, NOZONER]) seen.push(JSON.stringify(await call(db, user, 'promoAdminList')));
  seen.push(JSON.stringify(await call(db, ADMIN, 'promoAdminDetail', { key: c.id })));
  for (const user of [CREDIT, MANAGER, HR, DAUDI, VIEW_ASKED]) seen.push(JSON.stringify(await call(db, user, 'promoMine')));
  seen.push(JSON.stringify(await rate(db, MANAGER, c, 3)));
  seen.push(JSON.stringify(await open(db, GMO, { key: 'S2', sid: 'k1' })));
  seen.push(JSON.stringify(await ring(db, CREDIT)));
  seen.push(JSON.stringify(await close(db, ADMIN, c, 'recommended')));
  assert.ok(seen.length >= 14);
  for (const text of seen) for (const secret of SECRETS) assert.ok(!text.includes(secret), 'an answer carries ' + secret);
  const rows = JSON.stringify([db._dump('promotion_cases'), db._dump('promotion_ratings')]);
  for (const secret of SECRETS) assert.ok(!rows.includes(secret), 'a row kept ' + secret);
});

test('COST: the card reads the teams and the codes (as every screen does, kept in memory), the roles, one Settings row, the cases and their ratings; the asked person\'s read is the open cases, their own ratings and one code row', async () => {
  const c = kase({ roles: ['CREDIT ANALYST'] });
  const db = mk({ promotion_cases: [c], promotion_ratings: [rated(c, CREDIT, 4)] });
  let names = watch(db);
  await call(db, ADMIN, 'promoAdminList');
  assert.deepEqual([...new Set(names)].sort(), ['access_codes', 'promotion_cases', 'promotion_ratings', 'roles', 'settings', 'teams'], names.join(','));
  assert.equal(names.filter(n => n === 'promotion_ratings').length, 1);
  const db2 = mk({ promotion_cases: [c], promotion_ratings: [rated(c, CREDIT, 4)] });
  names = watch(db2);
  await call(db2, CREDIT, 'promoMine');
  assert.deepEqual([...new Set(names)].sort(), ['access_codes', 'promotion_cases', 'promotion_ratings'], names.join(','));
  assert.equal(names.filter(n => n === 'promotion_cases').length, 1);
  assert.equal(names.filter(n => n === 'promotion_ratings').length, 1);
  const db3 = mk({ promotion_cases: [c] });
  names = watch(db3);
  await call(db3, HR, 'promoMine');
  assert.ok(!names.includes('promotion_ratings'), 'nothing asked of this person: no read of ratings');
  assert.ok(!names.includes('access_codes'), 'and no read of the code row either');
});
