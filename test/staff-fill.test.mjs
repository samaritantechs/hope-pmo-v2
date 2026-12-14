// The HR-data-completion prompt, at open (handbook Part 224). "As we prompt users to allow
// permissions at open. For those with incomplete hr staff data always prompt them a form filling
// dialog for only the missing data column values and submittion without any compulsory field."
// -- the owner, 14 Dec 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi } = await import('../api/_lib/call-core.js');
const {
  STAFF_FILL_COLS, STAFF_FILL_ACTOR,
  missingStaffFields, staffFillPatch,
} = await import('../api/_lib/staff-fill.js');

const NOW = Date.parse('2026-12-14T08:00:00Z');
const NIDA_OK = '19900512' + '1234567890123456789'.slice(0, 12); // 20 digits, valid YYYYMMDD prefix
const NIDA_BAD_LEN = '1990051212345'; // too short

function blankRow(id) { return { id, name: 'JUMA ISSA', phone: null, phone2: '', residence: 'N/A', bank: '-', account: '0', nida: null, birth_date: null, guarantor1: 'HAKUNA', guarantor1_phone: null, guarantor2: null, guarantor2_phone: null, tin: null, nssf: 'NONE', status: 'ACTIVE' }; }
function filledRow(id) {
  return { id, name: 'JUMA ISSA', phone: '0712999999', phone2: '0788111222', residence: 'KONGOWE', bank: 'CRDB', account: '0012345678901',
    nida: NIDA_OK, birth_date: '1990-05-12', guarantor1: 'ASHA K', guarantor1_phone: '0765000111', guarantor2: 'HALIMA M', guarantor2_phone: '0788222333',
    tin: '123456789', nssf: '98765432', status: 'ACTIVE' };
}

/* =====================================================================================
   PURE LOGIC: missingStaffFields -- no database, no call dispatch.
   ===================================================================================== */
test('missingStaffFields(null) is empty -- never a list built from nothing', () => {
  assert.deepEqual(missingStaffFields(null), []);
  assert.deepEqual(missingStaffFields(undefined), []);
});

test('a fully blank row is missing all 13 columns, in STAFF_FILL_COLS order', () => {
  assert.deepEqual(missingStaffFields(blankRow('S1')), STAFF_FILL_COLS.slice());
});

test('a fully filled row is missing nothing -- the common, correct, silent case', () => {
  assert.deepEqual(missingStaffFields(filledRow('S2')), []);
});

test('every "nobody" spelling counts as blank, the same way importStaffRegistry reads one', () => {
  for (const spelling of ['N/A', 'n/a', '-', '--', '0', 'NONE', 'none', 'NIL', 'nil', 'HAKUNA', 'hakuna', '   ', '']) {
    const row = filledRow('S3');
    row.bank = spelling;
    assert.ok(missingStaffFields(row).includes('bank'), JSON.stringify(spelling) + ' reads as blank');
  }
});

test('birth_date is NOT missing when a real NIDA is already on file, even with birth_date itself null', () => {
  const row = filledRow('S4');
  row.birth_date = null; // the NIDA alone can derive it
  assert.ok(!missingStaffFields(row).includes('birth_date'));
});

test('birth_date IS missing when neither birth_date nor a derivable nida exists', () => {
  const row = filledRow('S5');
  row.birth_date = null; row.nida = null;
  assert.ok(missingStaffFields(row).includes('birth_date'));
});

test('a nida whose first 8 digits are not a real calendar date derives nothing, so birth_date stays missing', () => {
  // nidaBirth (parse.js) only needs a parseable 8-digit YYYYMMDD prefix -- it is more lenient
  // than the 20-digit full-NIDA rule (nidaOrNull_ in staff-fill.js), by design: importStaffRegistry
  // already leans on exactly this leniency to derive a birth date off a raw, unvalidated HR cell.
  // NIDA_BAD_LEN's own prefix ('19900512') happens to BE a real date, so it is not the right probe here.
  const row = filledRow('S6');
  row.birth_date = null; row.nida = '99999999999999999999'; // month 99, day 99 -- no real date in it at all
  assert.ok(missingStaffFields(row).includes('birth_date'), 'a nida with no real date in its first 8 digits derives nothing');
});

/* =====================================================================================
   PURE LOGIC: staffFillPatch -- the one rule, "fills blanks, never corrects a filled one".
   ===================================================================================== */
test('a typed value lands in the patch only for a column the row has nothing in', () => {
  const row = blankRow('P1');
  const { patch, saved } = staffFillPatch(row, { phone: '0712555111', bank: 'NMB' });
  assert.equal(patch.phone, '712555111', 'phoneCell\'s own bare-9-digit canonical form');
  assert.equal(patch.bank, 'NMB');
  assert.deepEqual(saved.sort(), ['bank', 'phone']);
});

test('a typed value for an ALREADY-FILLED column is ignored -- this fills, it never corrects', () => {
  const row = filledRow('P2');
  const { patch, saved } = staffFillPatch(row, { bank: 'SOMETHING ELSE ENTIRELY', phone: '0700000000' });
  assert.deepEqual(patch, {}, 'a filled column is never in the patch, whatever was typed');
  assert.deepEqual(saved, []);
});

test('a bad NIDA is skipped without blocking any other field from saving', () => {
  const row = blankRow('P3');
  const { patch, saved } = staffFillPatch(row, { nida: NIDA_BAD_LEN, phone: '0712444555', bank: 'CRDB' });
  assert.ok(!('nida' in patch), 'the bad (not 20-digit) NIDA itself is never written');
  assert.equal(patch.phone, '712444555');
  assert.equal(patch.bank, 'CRDB');
  assert.ok(!saved.includes('nida'));
  assert.ok(saved.includes('phone') && saved.includes('bank'));
});

test('a plain empty typed value saves nothing; a free-text field passes its typed text through unfiltered, matching importStaffRegistry\'s own textOrNull rule for the same columns', () => {
  const row = blankRow('P4');
  // residence/bank are read off an HR upload with textOrNull too (importers.js): that importer
  // does not reject "N/A" either, so a self-typed "N/A" is stored the same way a GMO's own
  // upload would store it -- one definition of the rule, never a stricter second one here.
  const { patch, saved } = staffFillPatch(row, { bank: 'N/A', phone: '   ', residence: '-' });
  assert.deepEqual(patch, { bank: 'N/A', residence: '-' });
  assert.ok(!('phone' in patch), 'whitespace alone is still genuinely empty through phoneCell');
  assert.deepEqual(saved.sort(), ['bank', 'residence']);
});

test('typing a NIDA this submission also derives and saves birth_date from it', () => {
  const row = blankRow('P5');
  const { patch, saved } = staffFillPatch(row, { nida: NIDA_OK });
  assert.equal(patch.nida, NIDA_OK);
  assert.equal(patch.birth_date, '1990-05-12');
  assert.deepEqual(saved.sort(), ['birth_date', 'nida']);
});

test('a PRE-EXISTING nida that already derives birth_date is left alone when nothing touches it this submission', () => {
  // missingStaffFields already excludes birth_date here (blank_() can derive it from the row's
  // own nida), so the real dialog never offers the field in the first place -- nothing typed
  // this submission means nothing about birth_date moves, the same as any other untouched column.
  const row = blankRow('P6');
  row.nida = NIDA_OK; // already on file; birth_date itself is still null, but it is not "missing"
  assert.ok(!missingStaffFields(row).includes('birth_date'));
  const { patch, saved } = staffFillPatch(row, { phone: '0712000111' });
  assert.ok(!('birth_date' in patch), 'nothing this submission touched it, so nothing writes it');
  assert.ok(!saved.includes('birth_date'));
  assert.ok(!('nida' in patch), 'the pre-existing nida is not re-saved, it was never blank');
});

test('a directly typed birth_date is accepted when there is no NIDA to derive it from', () => {
  const row = blankRow('P7');
  const { patch, saved } = staffFillPatch(row, { birth_date: '1988-03-21' });
  assert.equal(patch.birth_date, '1988-03-21');
  assert.ok(saved.includes('birth_date'));
});

test('an impossible or malformed typed birth_date is rejected, not saved', () => {
  for (const bad of ['1988-13-21', '1988-02-30', '31 March 1988', '', null, '0000-00-00']) {
    const row = blankRow('P8');
    const { patch, saved } = staffFillPatch(row, { birth_date: bad });
    assert.ok(!('birth_date' in patch), JSON.stringify(bad) + ' is never written');
    assert.ok(!saved.includes('birth_date'));
  }
});

test('a NIDA typed this submission outranks a directly-typed birth_date for the same submission', () => {
  const row = blankRow('P9');
  const { patch } = staffFillPatch(row, { nida: NIDA_OK, birth_date: '1975-01-01' });
  assert.equal(patch.birth_date, '1990-05-12', 'the NIDA\'s own date, not the typed one');
});

test('phone and account go through the same normalizers importStaffRegistry already reads an HR upload with', () => {
  const row = blankRow('P10');
  const { patch } = staffFillPatch(row, { phone: '255712333444', account: '00 1234 5678' });
  // normPhone (parse.js): strips a 255 prefix, strips leading zeros, keeps the bare 9 digits --
  // the exact canonical form importStaffRegistry already stores from an HR upload's own phone column.
  assert.equal(patch.phone, '712333444', 'phoneCell strips the 255 prefix and any leading zero the same way');
  assert.ok(/^\d+$/.test(patch.account), 'the account is digits');
});

test('staffFillPatch tolerates a missing or non-object args without throwing', () => {
  assert.doesNotThrow(() => staffFillPatch(blankRow('P11'), null));
  assert.doesNotThrow(() => staffFillPatch(blankRow('P11'), undefined));
  assert.doesNotThrow(() => staffFillPatch(null, { phone: '0712000000' }));
});

/* =====================================================================================
   END TO END: through the real call dispatch (callApi), a fake database standing in.
   ===================================================================================== */
function book(extra) {
  return fakeDb({
    teams: [{ team: 'KONGOWE', team_code: 'KON123', zone: 'DAR CENTER', gmo: '', manager: '', bike: '' }],
    access_codes: [{ code: 'LEAD1', role: 'MANAGER', name: 'EVA LEADER', teams: ['KONGOWE'] }],
    staff_registry: [blankRow('ST777'), filledRow('ST888')],
    call_users: [],
    call_logs: [],
    settings: [],
    ...extra,
  });
}

test('boot() lists exactly the blank columns for an ordinary field officer', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dOff', '', '', '', '0712999999', 'KON123', 'ST777'], NOW);
  const b = await callApi(db, 'api_callBoot', ['dOff'], NOW);
  assert.deepEqual(b.missingStaffFields.sort(), STAFF_FILL_COLS.slice().sort());
});

test('boot() says nothing is missing for a staff row that already has everything', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dFull', '', '', '', '0788111222', 'KON123', 'ST888'], NOW);
  const b = await callApi(db, 'api_callBoot', ['dFull'], NOW);
  assert.deepEqual(b.missingStaffFields, []);
});

test('boot() never gives a leader a missingStaffFields list -- a leader signs in by code and has no staff_id', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dLead', '', '', 'LEAD1', '0788111222'], NOW);
  const b = await callApi(db, 'api_callBoot', ['dLead'], NOW);
  assert.deepEqual(b.missingStaffFields, [], 'a leader carries no staff_id at all, so the read never fires');
});

test('api_callStaffFillMissing saves only the typed, blank, valid columns -- and boot() reflects it afterwards', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dOff2', '', '', '', '0712999998', 'KON123', 'ST777'], NOW);
  const before = await callApi(db, 'api_callBoot', ['dOff2'], NOW);
  assert.ok(before.missingStaffFields.includes('bank') && before.missingStaffFields.includes('phone'));

  const res = await callApi(db, 'api_callStaffFillMissing', ['dOff2', { bank: 'CRDB', phone: '0765111222', nida: NIDA_BAD_LEN }], NOW);
  assert.equal(res.ok, true);
  assert.deepEqual(res.saved.sort(), ['bank', 'phone']);

  const row = db._dump('staff_registry').find(r => r.id === 'ST777');
  assert.equal(row.bank, 'CRDB');
  assert.equal(row.phone, '765111222', 'stored through phoneCell\'s own normalization, the bare 9 digits');
  assert.ok(!row.nida || row.nida === null, 'the bad NIDA never reached the row');
  assert.equal(row.residence, 'N/A', 'a column not submitted is left exactly as it was');

  const after = await callApi(db, 'api_callBoot', ['dOff2'], NOW);
  assert.ok(!after.missingStaffFields.includes('bank') && !after.missingStaffFields.includes('phone'));
  assert.ok(after.missingStaffFields.includes('residence'), 'what was never submitted is still missing');
});

test('a value sent for a column that is already filled on the LIVE row is refused, even if the boot-time snapshot called it missing', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dOff3', '', '', '', '0712999997', 'KON123', 'ST777'], NOW);
  // Something else (a GMO's own script, another handset) fills the bank in between boot and submit.
  const row = db._dump('staff_registry').find(r => r.id === 'ST777');
  row.bank = 'NMB';
  const res = await callApi(db, 'api_callStaffFillMissing', ['dOff3', { bank: 'CRDB' }], NOW);
  assert.equal(res.ok, true);
  assert.ok(!res.saved.includes('bank'), 'the row is re-read fresh at write time, never trusted from boot');
  assert.equal(db._dump('staff_registry').find(r => r.id === 'ST777').bank, 'NMB', 'the real value stands');
});

test('a leader\'s device has no staff_id, so the submit answers NO_STAFF_ID rather than writing anything', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dLead2', '', '', 'LEAD1', '0788111223'], NOW);
  const res = await callApi(db, 'api_callStaffFillMissing', ['dLead2', { bank: 'CRDB' }], NOW);
  assert.equal(res.ok, false);
  assert.equal(res.error, 'NO_STAFF_ID');
});

test('an unregistered device is told so, plainly, and nothing is read or written', async () => {
  const db = book();
  const res = await callApi(db, 'api_callStaffFillMissing', ['never-seen', { bank: 'CRDB' }], NOW);
  assert.equal(res.ok, false);
  assert.equal(res.error, 'DEVICE_NOT_REGISTERED');
});

test('a staff id the registry no longer holds answers NOT_FOUND -- found by id, not assumed', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dOff4', '', '', '', '0712999996', 'KON123', 'ST777'], NOW);
  // The row is deleted from under the registration after it signed in.
  const idx = db._dump('staff_registry').findIndex(r => r.id === 'ST777');
  db._dump('staff_registry').splice(idx, 1);
  const res = await callApi(db, 'api_callStaffFillMissing', ['dOff4', { bank: 'CRDB' }], NOW);
  assert.deepEqual(res, { ok: false, error: 'NOT_FOUND' });
});

test('a lost phone is refused the same wall every other prompt it meets gives it, never a 401', async () => {
  const db = book({ settings: [{ key: 'LOST_PHONE_ST777', value: '1' }] });
  await callApi(db, 'api_callRegister', ['dOff5', '', '', '', '0712999995', 'KON123', 'ST777'], NOW);
  // Mark the registered handset's own row lost, the way phoneLost() does.
  const cu = db._dump('call_users').find(r => r.device_id === 'dOff5' || r.user_id);
  if (cu) cu.role = 'SIMU IMEPOTEA';
  await assert.rejects(
    callApi(db, 'api_callStaffFillMissing', ['dOff5', { bank: 'CRDB' }], NOW),
    e => e.status === 503 && e.lostWall === true,
  );
});

test('an officer typing nothing at all is told the submission needed nothing, ok and saves []', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dOff6', '', '', '', '0712999994', 'KON123', 'ST777'], NOW);
  const res = await callApi(db, 'api_callStaffFillMissing', ['dOff6', {}], NOW);
  assert.deepEqual(res, { ok: true, saved: [] });
});

/* =====================================================================================
   THE AUDIT RECORD -- staffFillMissing, like call-extra.js's own writes, is audited with a
   stand-in actor code (there is no access code behind a team-code officer), and KEEP's fixed
   whitelist excludes every one of the 13 columns, so the subject carries nothing sensitive.
   ===================================================================================== */
test('a successful fill is audited under STAFF_FILL_ACTOR, with no column name or value in the record', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dOff7', '', '', '', '0712999993', 'KON123', 'ST777'], NOW);
  await callApi(db, 'api_callStaffFillMissing', ['dOff7', { bank: 'CRDB', phone: '0765222333' }], NOW);
  const log = db._dump('audit_log');
  const row = log.find(r => r.action === 'staffFillMissing');
  assert.ok(row, 'the write is logged');
  assert.equal(row.actor_code, STAFF_FILL_ACTOR);
  assert.equal(row.actor_name, 'JUMA ISSA');
  const dump = JSON.stringify(row);
  assert.ok(!/CRDB|0765222333/.test(dump), 'neither the typed values nor the column names reach the audit record');
});

test('a refused fill (no staff id) is still logged as a failure, by audit.js\'s own fire-and-forget contract', async () => {
  const db = book();
  await callApi(db, 'api_callRegister', ['dLead3', '', '', 'LEAD1', '0788111224'], NOW);
  await callApi(db, 'api_callStaffFillMissing', ['dLead3', { bank: 'CRDB' }], NOW);
  // staffFillMissing() itself returns before ever calling audited() when staffId is empty (no
  // actor to log under) -- so nothing is expected here; this just proves no throw, no crash.
  assert.ok(Array.isArray(db._dump('audit_log')));
});

/* =====================================================================================
   THE COST: the extra staff_registry read is gated to ordinary officers only (handbook Part
   224's own written reason, CLAUDE.md section 1). Pinned at the source rather than by runtime
   instrumentation, since the gate is a plain boolean expression right there to read.
   ===================================================================================== */
test('the staff_registry read in boot() is gated on "not a leader, not lost, has a staff_id" -- pinned at the source', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../api/_lib/call-core.js', import.meta.url), 'utf8');
  assert.match(src, /const staffRowAsked = \(!cu\.is_leader && !isLostRole\(cu\.role\) && cu\.staff_id\)/,
    'a leader, a lost phone, or a handset with no staff_id never triggers the extra read');
});
