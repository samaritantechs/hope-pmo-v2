// A NIDA NUMBER IS ONE STAFF'S, AND A SECOND KEY WHEN ADDING (handbook Part 252, ledger A119).
//   "Nida no may act alternative primary key when adding staff it happens am adding the same nida then prompt to merge staff details into existing staff card -
//    NIDA no cant be on more than one user - but not compulsory field to fill as it is" -- the owner, 19 Dec 2026.
// What is held here, through the real portal door over the repository's own fake database (made-up people only):
//   * ADDING a staff whose NIDA is on another card adds nobody and writes nothing: the answer carries that card and every box beside what was typed, with what is ticked
//     to begin with; the same save sent again with `mergeInto` and `take` fills or replaces the ticked boxes of THAT card and nothing else;
//   * what a box is, when it is the same, empty or different, and the START DATE rule, is decided by the server (advMergeBoxes_), the page only draws it;
//   * EDITING a card to a NIDA another card holds is refused, naming the holder only to a viewer who may see that holder's zone; a card that already shares its NIDA
//     with another is still editable while its NIDA is left alone;
//   * a NIDA that is ALREADY ON SEVERAL CARDS (the live book held four such on 21 Dec, db/RUN-ME-122) is merged into none of them: adding is refused naming every card the
//     viewer may see and counting the rest, and the form writes that refusal into itself as text (handbook Part 253);
//   * a NIDA is optional, a number of nothing but zeros is no number, and two numbers are the same when their digits are (spaces, dashes, ".00", an exponent);
//   * the cost: no read is added to a save that collides with nobody;
//   * the page's prompt (advMergeHtml_, advMergeAsk_) is RUN, with hostile text in every box.
// tools/browser-checks/portal-hr-staff-nida.mjs does the same on the real page in a real browser, against the real server.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const NOW = Date.parse('2026-12-20T09:00:00Z');
const TODAY = '2026-12-20';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const ASHA = '20010721555550000000';      // made up
const JUMA = '19900505111110000000';
const OLD = '19850303222220000000';
const team = (name, zone, gmo) => ({ team: name, zone, gmo, opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, team_code: 'TC-' + name.slice(0, 3) });
const person = (id, name, role, zone, o = {}) => ({ id, name, role, zone, status: 'Active', reg_date: '2026-03-01', phone: null, phone2: null, residence: null, bank: null, account: null,
  nida: null, birth_date: null, guarantor1: null, guarantor1_phone: null, guarantor2: null, guarantor2_phone: null, tin: null, nssf: null, created_by: 'SEED', created_at: '2026-03-01T00:00:00Z', updated_by: null, updated_at: null, ...o });
const book = () => fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [team('KONGOWE', 'DAR EAST', 'GMO D'), team('MBAGALA', 'MARA', 'GMO M')],
  access_codes: [{ code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null }],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'MANAGEMENT', tabs: ['advstaff'] }], call_users: [], audit_log: [],
  staff_registry: [
    person('AAA/001/2026', 'ASHA ALI AMANI', 'Field Officer - KONGOWE', 'DAR EAST', { phone: '655000234', bank: 'CRDB', account: '0150000123456', nida: ASHA, birth_date: '2001-07-21', guarantor1: 'MAMA ASHA' }),
    person('BBB/002/2026', 'JUMA BAKARI OMARI', 'Field Officer - MBAGALA', 'MARA', { phone: '688222333', nida: JUMA, birth_date: '1990-05-05' }),
    person('CCC/003/2026', 'OLD STAFF MEMBER', 'Field Officer - KONGOWE', 'DAR EAST', { status: 'Inactive', nida: OLD, birth_date: '1985-03-03', residence: 'TEMEKE' }),
    person('DDD/004/2026', 'NIL ONE', 'Field Officer - KONGOWE', 'DAR EAST', { nida: '00000000000000000000' }),
    person('EEE/005/2026', 'NIL TWO', 'Field Officer - KONGOWE', 'DAR EAST', { nida: '0' }),
  ],
});
const HR = { code: 'H', name: 'HR PERSON', role: 'MANAGEMENT', teams: null, tabs: ['advstaff'] };
const DAR_ONLY = { code: 'S', name: 'HR DAR', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: ['advstaff'] };
const READER = { code: 'R', name: 'A READER', role: 'GMO', teams: null, tabs: ['advstaff'] };
const save = (db, who, p) => portalApi(db, who, 'advStaffSave', p, NOW);
const row = (db, id) => db._dump('staff_registry').find(r => r.id === id);
const rowsJson = db => JSON.stringify(db._dump('staff_registry'));
/** The form as a person fills it to add somebody whose NIDA is Asha's: every box typed another way, a new bank, a second phone, no guarantor. */
const asAsha = (o = {}) => ({ name: 'asha  ali amani', team: 'KONGOWE', role: 'Field Officer', phone: '0655 000 234', phone2: '0755 000 111', bank: 'NMB', account: '9990001',
  residence: 'KIGAMBONI', nida: '2001 0721 5555 5000 0000', regDate: TODAY, status: 'Active', ...o });
const box = (r, key) => r.boxes.find(b => b.key === key);

test('ADDING a staff whose NIDA is on another card adds nobody and writes nothing: the card and every box beside what was typed, with what is ticked to begin with', async () => {
  const db = book();
  const before = rowsJson(db);
  const r = await save(db, HR, asAsha());
  assert.equal(r.needsMerge, true); assert.equal(r.created, false); assert.equal(r.merged, false);
  assert.deepEqual(r.existing, { id: 'AAA/001/2026', name: 'ASHA ALI AMANI', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', status: 'Active' });
  assert.equal(rowsJson(db), before, 'nothing was written: no new card, no change to the old one');
  assert.deepEqual(r.boxes.map(b => b.key), ['name', 'phone', 'phone2', 'role', 'zone', 'residence', 'bank', 'account', 'birth_date', 'guarantor1', 'guarantor1_phone', 'guarantor2',
    'guarantor2_phone', 'tin', 'nssf', 'reg_date', 'status'], 'every box a merge may carry, in a fixed order');
  // the same, however it was typed (case, blanks, a leading zero on the phone): nothing to take
  for (const k of ['name', 'phone', 'role', 'zone', 'birth_date', 'status']) assert.equal(box(r, k).state, 'same', k + ' is the same as on the card');
  // an empty box on the card is FILLED, and a box that holds something else is REPLACED (what the owner brings is the latest: 17 Nov), both ticked to begin with
  for (const k of ['phone2', 'residence']) { assert.equal(box(r, k).state, 'fill', k); assert.equal(box(r, k).take, true, k + ' is ticked'); assert.equal(box(r, k).was, ''); }
  for (const k of ['bank', 'account']) { assert.equal(box(r, k).state, 'differs', k); assert.equal(box(r, k).take, true, k + ' is ticked'); }
  assert.equal(box(r, 'bank').was, 'CRDB'); assert.equal(box(r, 'bank').typed, 'NMB');
  assert.equal(box(r, 'phone2').typed, '755000111', 'what was typed is shown as the register would store it');
  // a box that was not typed has nothing to take
  for (const k of ['guarantor1', 'guarantor2', 'tin', 'nssf']) { assert.equal(box(r, k).state, 'none', k); assert.equal(box(r, k).take, false, k); }
  assert.equal(box(r, 'guarantor1').was, 'MAMA ASHA', 'what the card holds is shown, so it is clear what would NOT change');
  // typed in other letters or with other blanks than the card holds, a box is still the SAME: nothing to take (the card's MAMA ASHA and a typed "mama  asha")
  const rg = await save(db, HR, asAsha({ guarantor1: 'mama  asha' }));
  assert.equal(box(rg, 'guarantor1').state, 'same'); assert.equal(box(rg, 'guarantor1').take, false);
  // THE START DATE the form always carries (today) is not a typed fact: it never replaces a start date the card has, and it fills an empty one
  assert.equal(box(r, 'reg_date').state, 'differs'); assert.equal(box(r, 'reg_date').take, false);
  const db2 = fakeDb({ ...Object.fromEntries(['settings', 'teams', 'access_codes', 'roles', 'call_users', 'audit_log'].map(t => [t, db._dump(t)])),
    staff_registry: db._dump('staff_registry').map(x => (x.id === 'AAA/001/2026' ? { ...x, reg_date: null } : x)) });
  const r2 = await save(db2, HR, asAsha());
  assert.equal(box(r2, 'reg_date').state, 'fill'); assert.equal(box(r2, 'reg_date').take, true);
});

test('THE MERGE: the ticked boxes of THAT card are filled or replaced and nothing else; a box typed empty never erases; no card is added; the same merge twice changes nothing more', async () => {
  const db = book();
  const first = await save(db, HR, asAsha());
  const ask = first.existing.id;
  const r = await save(db, HR, asAsha({ mergeInto: ask, take: ['phone2', 'bank', 'residence', 'guarantor1', 'tin'] }));
  assert.equal(r.merged, true); assert.equal(r.created, false); assert.equal(r.id, 'AAA/001/2026');
  assert.deepEqual(r.took.slice().sort(), ['bank', 'phone2', 'residence'], 'guarantor1 and tin were ticked but typed empty: they carry nothing and the card keeps what it holds');
  assert.equal(db._dump('staff_registry').length, 5, 'no card was added');
  const a = row(db, 'AAA/001/2026');
  assert.equal(a.bank, 'NMB'); assert.equal(a.phone2, '755000111'); assert.equal(a.residence, 'KIGAMBONI');
  assert.equal(a.account, '0150000123456', 'a box that was not ticked keeps what it held, although something else was typed');
  assert.equal(a.guarantor1, 'MAMA ASHA', 'a box typed empty never erases the card');
  assert.equal(a.nida, ASHA); assert.equal(a.id, 'AAA/001/2026'); assert.equal(a.name, 'ASHA ALI AMANI'); assert.equal(a.reg_date, '2026-03-01'); assert.equal(a.created_by, 'SEED');
  assert.equal(a.updated_by, 'HR PERSON'); assert.ok(a.updated_at, 'who and when are on the card');
  // the other cards are as they were
  assert.equal(row(db, 'BBB/002/2026').phone, '688222333');
  // the same merge again: the same boxes, the same result
  const again = JSON.stringify(a);
  await save(db, HR, asAsha({ mergeInto: ask, take: ['phone2', 'bank', 'residence'] }));
  assert.equal(JSON.stringify({ ...row(db, 'AAA/001/2026'), updated_at: null }), JSON.stringify({ ...JSON.parse(again), updated_at: null }));
});

test('THE MERGE GUARDS: another card, an empty tick, a tick of what is not a box, a card changed meanwhile, a card of another zone, a reader', async () => {
  const db = book();
  const before = rowsJson(db);
  // a mergeInto that is not the card that holds the NIDA is refused: nothing is written
  await assert.rejects(() => save(db, HR, asAsha({ mergeInto: 'BBB/002/2026', take: ['bank'] })), e => e.status === 400 && /changed while you were typing/.test(e.message));
  // nothing ticked, and only things that are no box (an ID, the NIDA, a made-up key): refused
  await assert.rejects(() => save(db, HR, asAsha({ mergeInto: 'AAA/001/2026', take: [] })), e => e.status === 400 && /Tick at least one box/.test(e.message));
  await assert.rejects(() => save(db, HR, asAsha({ mergeInto: 'AAA/001/2026' })), e => e.status === 400 && /Tick at least one box/.test(e.message));
  await assert.rejects(() => save(db, HR, asAsha({ mergeInto: 'AAA/001/2026', take: ['id', 'nida', 'created_by', 'is_admin'] })), e => e.status === 400 && /Tick at least one box/.test(e.message));
  assert.equal(rowsJson(db), before, 'every refusal wrote nothing');
  // the ID written another way (case, blanks) is the same card
  assert.equal((await save(db, HR, asAsha({ mergeInto: ' aaa/001/2026 ', take: ['bank'] }))).merged, true);
  // THE CARD CHANGED BETWEEN THE PROMPT AND THE MERGE (another person gave it another NIDA): nothing is merged into the wrong person, and nothing is ADDED in its place --
  // the person asked to merge, so a card that has stopped holding that NIDA is told, never silently turned into a new staff
  const db3 = book();
  await save(db3, HR, asAsha());
  db3._dump('staff_registry').find(r => r.id === 'AAA/001/2026').nida = '19700101999990000000';
  const before3 = rowsJson(db3);
  await assert.rejects(() => save(db3, HR, asAsha({ mergeInto: 'AAA/001/2026', take: ['bank'] })), e => e.status === 400 && /changed while you were typing/.test(e.message));
  assert.equal(rowsJson(db3), before3, 'not merged, not added: the book is exactly as it was');
  // and a merge asked for while ANOTHER card holds the NIDA now is refused too
  db3._dump('staff_registry').find(r => r.id === 'BBB/002/2026').nida = ASHA;
  db3._dump('staff_registry').find(r => r.id === 'AAA/001/2026').nida = '19700101999990000000';
  await assert.rejects(() => save(db3, HR, asAsha({ mergeInto: 'AAA/001/2026', take: ['bank'] })), e => e.status === 400 && /changed while you were typing/.test(e.message));
  // THE CARD CHANGES BETWEEN THE TWO READS OF ONE REQUEST (the list that found the holder, then the holder's own row by its key): the second read is the one that is trusted,
  // so a card that has just stopped holding the NIDA is told and nothing is merged into it
  const db5 = book();
  const realFrom = db5.from.bind(db5);
  db5.from = t => {
    const q = realFrom(t);
    if (t !== 'staff_registry') return q;
    const sel = q.select.bind(q);
    q.select = (cols, ...rest) => { if (cols === '*') row(db5, 'AAA/001/2026').nida = '19700101999990000000'; return sel(cols, ...rest); };
    return q;
  };
  await assert.rejects(() => save(db5, HR, asAsha({ mergeInto: 'AAA/001/2026', take: ['bank'] })), e => e.status === 400 && /changed while you were typing/.test(e.message));
  assert.equal(row(db5, 'AAA/001/2026').bank, 'CRDB', 'nothing was merged into the card that stopped holding the NIDA between the two reads');
  // A CARD OF ANOTHER ZONE: a viewer who holds DAR EAST only, a NIDA that is on a card of MARA -- refused in words that name nobody, at the prompt and at the merge
  const db4 = book();
  for (const p of [{ name: 'somebody new', zone: 'DAR EAST', nida: JUMA }, { name: 'somebody new', zone: 'DAR EAST', nida: JUMA, mergeInto: 'BBB/002/2026', take: ['bank'] }]) {
    await assert.rejects(() => save(db4, DAR_ONLY, p), e => e.status === 403 && /another zone/.test(e.message) && !/JUMA|BBB|MARA/i.test(e.message), 'the refusal names no person, no ID and no zone');
  }
  assert.equal(row(db4, 'BBB/002/2026').bank, null);
  // a viewer who may not edit is refused before anything about the NIDA is looked at
  await assert.rejects(() => save(db4, READER, asAsha()), e => e.status === 403 && /Read-only/i.test(e.message));
});

test('A RETURNING STAFF: the card of somebody who left (Inactive) is found by the NIDA, and the merge can bring them back (the status box is ticked, since the form says Active)', async () => {
  const db = book();
  const r = await save(db, HR, { name: 'old staff member', team: 'KONGOWE', role: 'Field Officer', nida: OLD, phone: '0711 222 333', regDate: TODAY, status: 'Active' });
  assert.equal(r.needsMerge, true); assert.equal(r.existing.id, 'CCC/003/2026'); assert.equal(r.existing.status, 'Inactive');
  assert.equal(box(r, 'status').state, 'differs'); assert.equal(box(r, 'status').take, true); assert.equal(box(r, 'status').was, 'Inactive');
  assert.equal(box(r, 'phone').state, 'fill');
  const m = await save(db, HR, { name: 'old staff member', team: 'KONGOWE', role: 'Field Officer', nida: OLD, phone: '0711 222 333', regDate: TODAY, status: 'Active', mergeInto: 'CCC/003/2026', take: ['status', 'phone'] });
  assert.deepEqual(m.took.slice().sort(), ['phone', 'status']);
  assert.equal(row(db, 'CCC/003/2026').status, 'Active'); assert.equal(row(db, 'CCC/003/2026').phone, '711222333'); assert.equal(row(db, 'CCC/003/2026').residence, 'TEMEKE');
  assert.equal(db._dump('staff_registry').length, 5);
});

test('EDITING a card to a NIDA another card holds is refused (naming the holder only to a viewer who may see that holder\'s zone); leaving its own NIDA alone is always allowed, even where two cards already share one', async () => {
  const db = book();
  const edit = (who, id, o) => save(db, who, { id, name: 'ASHA ALI AMANI', zone: 'DAR EAST', ...o });
  await assert.rejects(() => edit(HR, 'AAA/001/2026', { nida: JUMA }), e => e.status === 400 && /JUMA BAKARI OMARI \(BBB\/002\/2026\)/.test(e.message) && /one NIDA number belongs to one staff only/.test(e.message));
  await assert.rejects(() => edit(DAR_ONLY, 'AAA/001/2026', { nida: JUMA }), e => e.status === 403 && !/JUMA|BBB|MARA/i.test(e.message), 'a viewer of DAR EAST is not told whose card in MARA it is');
  await assert.rejects(() => edit(HR, 'DDD/004/2026', { nida: ASHA }), e => e.status === 400, 'a card with no NIDA given one that another holds');
  assert.equal(row(db, 'AAA/001/2026').nida, ASHA, 'a refused edit wrote nothing'); assert.equal(row(db, 'DDD/004/2026').nida, '00000000000000000000');
  // its own NIDA, written again another way, or left empty on the form: allowed
  assert.equal((await edit(HR, 'AAA/001/2026', { nida: '2001 0721 5555 5000 0000', bank: 'NMB' })).created, false);
  assert.equal(row(db, 'AAA/001/2026').bank, 'NMB');
  // a NIDA that nobody holds: allowed, and the birth date follows it
  assert.equal((await edit(HR, 'AAA/001/2026', { nida: '19800202111110000000' })).birth_date, '1980-02-02');
  // TWO CARDS THAT ALREADY SHARE A NIDA (the book as it is today may hold such a pair): either is still editable while its NIDA is left alone, and neither can take a third's
  const dup = fakeDb({ ...Object.fromEntries(['settings', 'teams', 'access_codes', 'roles', 'call_users', 'audit_log'].map(t => [t, book()._dump(t)])),
    staff_registry: [person('P1/001/2026', 'PAIR ONE', 'Field Officer - KONGOWE', 'DAR EAST', { nida: ASHA }), person('P2/002/2026', 'PAIR TWO', 'Field Officer - KONGOWE', 'DAR EAST', { nida: ASHA }),
      person('P3/003/2026', 'PAIR THREE', 'Field Officer - KONGOWE', 'DAR EAST', { nida: JUMA })] });
  assert.equal((await save(dup, HR, { id: 'P1/001/2026', name: 'PAIR ONE', zone: 'DAR EAST', nida: ASHA, bank: 'CRDB' })).created, false, 'unchanged NIDA: not turned on what the book already holds');
  assert.equal(dup._dump('staff_registry').find(r => r.id === 'P1/001/2026').bank, 'CRDB');
  await assert.rejects(() => save(dup, HR, { id: 'P3/003/2026', name: 'PAIR THREE', zone: 'DAR EAST', nida: ASHA }), e => e.status === 400);
});

/* A NIDA ALREADY ON SEVERAL CARDS (handbook Part 253). The owner ran db/RUN-ME-122 on the live book on 21 Dec: four numbers, each on two cards (one person filed twice, three pairs
   of two different people one of whom has a wrong number). Which card such a number "really" belongs to is not for the code to guess, so adding it merges into NONE of them. */
const multi = () => fakeDb({ ...Object.fromEntries(['settings', 'teams', 'access_codes', 'roles', 'call_users', 'audit_log'].map(t => [t, book()._dump(t)])),
  staff_registry: [
    person('M1/001/2026', 'MULTI ONE', 'Field Officer - KONGOWE', 'DAR EAST', { nida: ASHA, phone: '655111111' }),
    person('M2/002/2026', 'MULTI TWO', 'Field Officer - KONGOWE', 'DAR EAST', { nida: ASHA, status: 'Inactive' }),
    person('M3/003/2026', 'MULTI THREE', 'Field Officer - MBAGALA', 'MARA', { nida: ASHA }),
    person('S1/004/2026', 'SINGLE ONE', 'Field Officer - KONGOWE', 'DAR EAST', { nida: JUMA }),
    person('N1/005/2026', 'NO NIDA', 'Field Officer - KONGOWE', 'DAR EAST', {}),
  ] });

test('A NIDA ALREADY ON SEVERAL CARDS is merged into none of them: adding is refused naming every card the viewer may see, counting the rest, and writing nothing', async () => {
  const db = multi();
  const before = rowsJson(db);
  // a viewer of every zone: all three cards are named (the Inactive one too: no card is preferred), and how many there are
  await assert.rejects(() => save(db, HR, asAsha()), e => e.status === 400 && /3 cards/.test(e.message) && /kadi 3/.test(e.message)
    && /MULTI ONE \(M1\/001\/2026\)/.test(e.message) && /MULTI TWO \(M2\/002\/2026\)/.test(e.message) && /MULTI THREE \(M3\/003\/2026\)/.test(e.message)
    && /nobody is added or merged/.test(e.message) && /hakuna anayeongezwa wala kuunganishwa/.test(e.message), 'every holder is named and nobody is chosen');
  assert.equal(rowsJson(db), before, 'nothing was written: nobody added, nobody merged');
  // a merge asked for into one of the holders is refused the same way: the choice between them is not made by the code
  for (const into of ['M1/001/2026', 'M2/002/2026', 'M3/003/2026']) {
    await assert.rejects(() => save(db, HR, asAsha({ mergeInto: into, take: ['bank', 'phone2'] })), e => e.status === 400 && /3 cards/.test(e.message));
  }
  assert.equal(rowsJson(db), before, 'no merge was made into any of them');
  // a viewer of DAR EAST only: the two cards of her zone are named, the third is counted and never named
  await assert.rejects(() => save(db, DAR_ONLY, asAsha()), e => e.status === 400 && /3 cards/.test(e.message) && /MULTI ONE \(M1\/001\/2026\)/.test(e.message) && /MULTI TWO \(M2\/002\/2026\)/.test(e.message)
    && /and 1 in other zones/.test(e.message) && /na 1 za zone nyingine/.test(e.message) && !/MULTI THREE|M3\/003|MARA/i.test(e.message), 'the card of another zone is counted, not named');
  // a viewer who may see NONE of the cards: the same words as for one card of another zone, naming nobody and counting nothing
  const far = fakeDb({ ...Object.fromEntries(['settings', 'teams', 'access_codes', 'roles', 'call_users', 'audit_log'].map(t => [t, book()._dump(t)])),
    staff_registry: [person('X1/001/2026', 'FAR ONE', 'Field Officer - MBAGALA', 'MARA', { nida: ASHA }), person('X2/002/2026', 'FAR TWO', 'Field Officer - MBAGALA', 'MARA', { nida: ASHA })] });
  await assert.rejects(() => save(far, DAR_ONLY, asAsha()), e => e.status === 403 && /another zone/.test(e.message) && !/FAR|X1|X2|MARA|2 cards|kadi 2/i.test(e.message), 'nothing of those cards, not even how many');
  // one holder is as it was: the prompt
  const one = await save(db, HR, asAsha({ nida: JUMA }));
  assert.equal(one.needsMerge, true); assert.equal(one.existing.id, 'S1/004/2026');
  // a refusal reads the registry once and writes nothing (counted)
  const calls = [];
  const from = db.from.bind(db);
  db.from = n => { if (n === 'staff_registry') calls.push(n); return from(n); };
  await assert.rejects(() => save(db, HR, asAsha()), e => e.status === 400);
  assert.equal(calls.length, 1, 'the one read of every card, and no second read of a card by its key');
});

test('SEVERAL CARDS ON ONE NIDA: editing a card onto it is refused naming every holder; a holder keeps saving while its NIDA is left alone; correcting a wrong number brings the single-holder prompt back', async () => {
  const db = multi();
  // a card with no NIDA given that number: refused, all three named, nothing written
  const before = rowsJson(db);
  await assert.rejects(() => save(db, HR, { id: 'N1/005/2026', name: 'NO NIDA', zone: 'DAR EAST', nida: ASHA }), e => e.status === 400 && /3 cards/.test(e.message) && /MULTI TWO \(M2\/002\/2026\)/.test(e.message));
  assert.equal(rowsJson(db), before);
  // a viewer of one zone editing onto it is told the same as at an add: the cards of her zone, and how many are elsewhere
  await assert.rejects(() => save(db, DAR_ONLY, { id: 'N1/005/2026', name: 'NO NIDA', zone: 'DAR EAST', nida: ASHA }), e => e.status === 400 && /and 1 in other zones/.test(e.message) && !/MULTI THREE|M3\/003|MARA/i.test(e.message));
  // the number is on three cards, and each of them keeps saving while its NIDA is left alone: the rule is not turned on what the book already holds
  assert.equal((await save(db, HR, { id: 'M1/001/2026', name: 'MULTI ONE', zone: 'DAR EAST', nida: ASHA, bank: 'CRDB' })).created, false);
  assert.equal(row(db, 'M1/001/2026').bank, 'CRDB');
  // the admin settles them: the Inactive duplicate has its number cleared (an empty box writes nothing: no NIDA), the card of another person gets her own number
  await save(db, HR, { id: 'M2/002/2026', name: 'MULTI TWO', zone: 'DAR EAST', status: 'Inactive' });
  assert.equal(row(db, 'M2/002/2026').nida, null, 'a NIDA box left empty clears the number');
  // two cards still hold it: still refused, with two named
  await assert.rejects(() => save(db, HR, asAsha()), e => e.status === 400 && /2 cards/.test(e.message) && /MULTI ONE/.test(e.message) && /MULTI THREE/.test(e.message) && !/MULTI TWO/.test(e.message));
  const fixed = await save(db, HR, { id: 'M3/003/2026', name: 'MULTI THREE', zone: 'MARA', nida: '1991 0303 7777 7000 0000' });
  assert.equal(fixed.created, false); assert.equal(fixed.birth_date, '1991-03-03', 'the corrected number brings its birth date');
  // one card holds it now: the add is the single-holder prompt again, naming that card
  const prompt = await save(db, HR, asAsha());
  assert.equal(prompt.needsMerge, true); assert.equal(prompt.existing.id, 'M1/001/2026');
  const merged = await save(db, HR, asAsha({ mergeInto: 'M1/001/2026', take: ['phone2'] }));
  assert.equal(merged.merged, true); assert.equal(row(db, 'M1/001/2026').phone2, '755000111');
});

test('A NIDA IS OPTIONAL, NOTHING BUT ZEROS IS NO NUMBER, AND TWO NUMBERS ARE THE SAME WHEN THEIR DIGITS ARE', async () => {
  const db = book();
  // no NIDA at all, twice: two cards (it is not compulsory)
  assert.equal((await save(db, HR, { name: 'NO NIDA ONE', zone: 'DAR EAST' })).created, true);
  assert.equal((await save(db, HR, { name: 'NO NIDA TWO', zone: 'DAR EAST' })).created, true);
  // zeros and a lone nought: a "nil" typed into the box: no collision with the two cards that hold one
  assert.equal((await save(db, HR, { name: 'NIL THREE', zone: 'DAR EAST', nida: '00000000000000000000' })).created, true);
  assert.equal((await save(db, HR, { name: 'NIL FOUR', zone: 'DAR EAST', nida: '0' })).created, true);
  // the same digits written another way are the same number: spaces, dashes, the sheet's ".00", a number rounded into an exponent
  for (const typed of ['2001-0721-5555-5000-0000', ' 20010721555550000000 ', '20010721555550000000.00', '2.001072155555e+19']) {
    const r = await save(db, HR, { name: 'SOMEBODY ELSE', zone: 'DAR EAST', nida: typed });
    assert.equal(r.needsMerge, true, JSON.stringify(typed) + ' is the NIDA of ASHA ALI AMANI');
    assert.equal(r.existing.id, 'AAA/001/2026');
  }
  // a number an older script stored as it was written (dashes) is still found by its digits, when an add or an edit meets it
  await db.from('staff_registry').insert(person('FFF/006/2026', 'STORED WITH DASHES', 'Field Officer - KONGOWE', 'DAR EAST', { nida: '1985-0707-4444-4000-0000' }));
  const dashed = await save(db, HR, { name: 'THE SAME NUMBER, DIGITS ONLY', zone: 'DAR EAST', nida: '19850707444440000000' });
  assert.equal(dashed.needsMerge, true, 'a card whose NIDA is stored with dashes is the holder of its digits');
  assert.equal(dashed.existing.id, 'FFF/006/2026');
  await assert.rejects(() => save(db, HR, { id: 'AAA/001/2026', name: 'ASHA ALI AMANI', zone: 'DAR EAST', nida: '19850707444440000000' }), e => e.status === 400, 'an edit onto it is refused as well');
  assert.equal((await save(db, HR, { id: 'FFF/006/2026', name: 'STORED WITH DASHES', zone: 'DAR EAST', nida: '19850707444440000000' })).created, false, 'and the card itself saves with its own number written as digits');
  // a NIDA that nobody holds adds a staff as always
  const fresh = await save(db, HR, { name: 'A NEW PERSON', zone: 'DAR EAST', nida: '19950909333330000000' });
  assert.equal(fresh.created, true); assert.equal(fresh.birth_date, '1995-09-09');
  // an ID typed for a staff who is not on file does not make a duplicate of the NIDA: the NIDA still finds the card
  const typedId = await save(db, HR, { id: 'new/777/2026', name: 'SOMEBODY ELSE', zone: 'DAR EAST', nida: ASHA });
  assert.equal(typedId.needsMerge, true);
  assert.equal(db._dump('staff_registry').find(r => r.id === 'NEW/777/2026'), undefined);
});

test('COST: a save that collides with nobody reads the registry once and writes once, exactly as before; a collision adds ONE read by the card\'s key', async () => {
  const count = async (p, who = HR) => {
    const db = book();
    const calls = [];
    const from = db.from.bind(db);
    db.from = n => { const q = from(n); if (n !== 'staff_registry') return q; calls.push('staff_registry'); return q; };
    await save(db, who, p);
    return calls.length;
  };
  const plain = await count({ name: 'A NEW PERSON', zone: 'DAR EAST', nida: '19950909333330000000' });
  const none = await count({ name: 'A NEW PERSON TOO', zone: 'DAR EAST' });
  assert.equal(plain, none, 'a NIDA nobody holds costs what no NIDA costs');
  assert.equal(plain, 2, 'one read of the registry and one insert, as before this change');
  assert.equal(await count(asAsha()), 2, 'the prompt: the one read, and one read of that card by its key; nothing is written');
  assert.equal(await count(asAsha({ mergeInto: 'AAA/001/2026', take: ['bank'] })), 3, 'the merge: the one read, the card by its key, one update');
  const source = read('api/_lib/portal-core.js');
  const body = source.slice(source.indexOf('async function advStaffSave'), source.indexOf('async function advStaffStatus'));
  assert.match(body, /select\('id, name, zone, nida'\)/, 'the read of every card is four columns');
  assert.ok(!/select\('\*'\)/.test(body), 'a save never reads every card whole: the one card is read whole only inside the merge');
  assert.match(source.slice(source.indexOf('async function advStaffMerge_'), source.indexOf('async function advStaffSave')), /select\('\*'\)\.eq\('id', holder\.id\)\.maybeSingle\(\)/);
});

// ---- the page ----
const advance = read('public/mod/advance.js');
function pagePrompt() {
  const i = advance.indexOf('var ADV_BOX_LABELS_'), j = advance.indexOf("/* HR'S REGISTRY: the sheet's DATABASE tab.");
  assert.ok(i > 0 && j > i, 'the prompt\'s code is in the module');
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const els = {};
  const toasts = [];
  const f = new Function('esc', '$', 'toast', advance.slice(i, j) + '\nreturn { advMergeHtml_, advMergeAsk_, ADV_BOX_LABELS_ };');
  return { api: f(esc, sel => els[sel] || null, (m, bad) => toasts.push({ m, bad: !!bad })), els, toasts };
}
const answer = {
  needsMerge: true, existing: { id: 'AAA/001/2026', name: 'ASHA <b>ALI</b>', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', status: 'Active' },
  boxes: [
    { key: 'name', was: 'ASHA', typed: 'ASHA', state: 'same', take: false },
    { key: 'phone2', was: '', typed: '755000111', state: 'fill', take: true },
    { key: 'bank', was: '<img src=x onerror=alert(1)>', typed: '"NMB"', state: 'differs', take: true },
    { key: 'reg_date', was: '2026-03-01', typed: '2026-12-20', state: 'differs', take: false },
    { key: 'tin', was: '', typed: '', state: 'none', take: false },
  ],
};

test('THE PAGE\'S PROMPT is drawn from the server\'s answer as text: every box that differs has a tick (ticked as the server said), the same and the empty are not asked about, nothing typed or held is markup', () => {
  const { api } = pagePrompt();
  const h = api.advMergeHtml_(answer);
  assert.equal((h.match(/class="asTake"/g) || []).length, 3, 'a tick for each of the three boxes that differ or fill');
  assert.match(h, /data-k="phone2"[^>]* checked/); assert.match(h, /data-k="bank"[^>]* checked/);
  assert.ok(!/data-k="reg_date"[^>]* checked/.test(h), 'the start date is not ticked');
  assert.ok(!/data-k="name"/.test(h) && !/data-k="tin"/.test(h), 'a box that is the same, or was not typed, is not offered');
  assert.match(h, /1 visanduku ni sawa na kadi\. \/ 1 boxes are the same as on the card\./);
  assert.ok(!/<img|<b>ALI/.test(h) && /&lt;img src=x onerror=alert\(1\)&gt;/.test(h) && /&quot;NMB&quot;/.test(h) && /ASHA &lt;b&gt;ALI&lt;\/b&gt;/.test(h), 'everything is text');
  assert.match(h, /id="asMergeGo"[^>]*>Unganisha kwenye AAA\/001\/2026 \/ Merge into AAA\/001\/2026</); assert.match(h, /id="asMergeBack"/);
  for (const k of Object.keys(api.ADV_BOX_LABELS_)) assert.ok(api.ADV_BOX_LABELS_[k].length > 2, 'a label for ' + k);
  // nothing to take: the words say so and there is no Merge button, only the way back
  const none = api.advMergeHtml_({ needsMerge: true, existing: answer.existing, boxes: [{ key: 'name', was: 'A', typed: 'A', state: 'same', take: false }] });
  assert.match(none, /there is nothing to take/); assert.ok(!/asMergeGo/.test(none)); assert.match(none, /asMergeBack/);
});

test('THE PAGE\'S PROMPT, RUN: Merge sends the ticked boxes with the card\'s ID, nothing ticked sends nothing, Back empties the prompt and keeps the form', async () => {
  const { api, els, toasts } = pagePrompt();
  const mk = (k, checked) => ({ checked, getAttribute: () => k });
  const ticks = [mk('phone2', true), mk('bank', false), mk('reg_date', true)];
  const buttons = {};
  els['#asMerge'] = { innerHTML: '', querySelectorAll: () => ticks, scrollIntoView() {} };
  const wire = () => { for (const id of ['#asMergeGo', '#asMergeBack']) els[id] = buttons[id] = {}; };
  // the page wires the buttons after innerHTML is set: the stub does the same on assignment
  Object.defineProperty(els['#asMerge'], 'innerHTML', { set(v) { this._h = v; wire(); }, get() { return this._h || ''; } });
  const sent = [];
  api.advMergeAsk_(answer, extra => { sent.push(extra); return Promise.resolve(); });
  assert.match(els['#asMerge'].innerHTML, /asMergeGo/);
  buttons['#asMergeGo'].onclick();
  assert.deepEqual(sent, [{ mergeInto: 'AAA/001/2026', take: ['phone2', 'reg_date'] }], 'the ticked boxes only, and the card the server named');
  assert.equal(buttons['#asMergeGo'].disabled, true, 'pressed once, off until the answer');
  await Promise.resolve(); await Promise.resolve();
  assert.equal(buttons['#asMergeGo'].disabled, false);
  ticks.forEach(t => { t.checked = false; });
  buttons['#asMergeGo'].onclick();
  assert.equal(sent.length, 1, 'nothing ticked: nothing sent');
  assert.deepEqual(toasts, [{ m: 'Chagua angalau kisanduku kimoja cha kuchukua. / Tick at least one box to take.', bad: true }]);
  buttons['#asMergeBack'].onclick();
  assert.equal(els['#asMerge'].innerHTML, '', 'Back takes the prompt away');
});

test('THE FORM sends mergeInto and take through the one body builder, and handles the answer that asks to merge', () => {
  const m = advance.slice(advance.indexOf('$(\'#asSave\').onclick'), advance.indexOf('if (!isNew) {'));
  assert.match(m, /var body = function\(extra\)/); assert.match(m, /for \(var k in extra\)/);
  assert.match(m, /r && r\.needsMerge\) advMergeAsk_\(r, function\(extra\)\{ return srv\('advStaffSave', body\(extra\)\)/);
  assert.match(m, /r\.merged \? 'Imeunganishwa \/ Merged into: '/);
  assert.match(advance, /<div id="asMerge"><\/div>/);
});

test('THE FORM writes every refusal into the form as TEXT (a NIDA on several cards names each of them, and a toast does not stay long enough to read them) and a new press starts clean', () => {
  const m = advance.slice(advance.indexOf('$(\'#asSave\').onclick'), advance.indexOf('if (!isNew) {'));
  const f = m.match(/var fail = function\(e\)\{([\s\S]*?)\n    \};/);
  assert.ok(f, 'the form has one handler for a refusal');
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const els = { '#asNote': { innerHTML: '', scrolled: 0, scrollIntoView() { this.scrolled++; } } };
  const toasts = [];
  const fail = new Function('toast', '$', 'esc', 'return function(e){' + f[1] + '\n};')((t, bad) => toasts.push({ t, bad: !!bad }), sel => els[sel] || null, esc);
  fail(new Error('NIDA-No hii tayari iko kwenye kadi 3: MULTI <b>ONE</b> (M1/001/2026) / This NIDA number is already on 3 cards.'));
  assert.equal(toasts.length, 1); assert.equal(toasts[0].bad, true, 'still a red toast');
  assert.match(els['#asNote'].innerHTML, /^<div class="note bad">/, 'and a red note in the form');
  assert.ok(/MULTI &lt;b&gt;ONE&lt;\/b&gt; \(M1\/001\/2026\)/.test(els['#asNote'].innerHTML) && !/<b>ONE/.test(els['#asNote'].innerHTML), 'the words are text, never markup');
  assert.equal(els['#asNote'].scrolled, 1, 'the note is brought into view');
  fail('an answer that is only text');
  assert.match(els['#asNote'].innerHTML, /an answer that is only text/, 'a refusal that is not an Error is drawn too');
  // an older drawer with no note box still toasts and does not throw
  delete els['#asNote'];
  fail(new Error('plain'));
  assert.equal(toasts.length, 3);
  // a new press starts from a clean form: the old prompt and the old refusal are emptied before the request is made
  assert.match(m, /if \(mg\) mg\.innerHTML = ''; if \(nt0\) nt0\.innerHTML = '';[^\n]*\n    srv\('advStaffSave', body\(\)\)/, 'cleared right before the request');
  assert.match(advance, /<div id="asMerge"><\/div><div id="asNote"><\/div>/, 'the note box sits right under the prompt box');
});
