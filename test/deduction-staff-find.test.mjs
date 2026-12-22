/* THE DEDUCTION FORM'S NAME BOX SUGGESTS FROM HR'S REGISTRY (handbook Part 171).
     "When filling deductions – staff names can be searched directly from HR DB too." -- the owner, 29 Nov 2026
   The server side (`dedStaffFind`) is run through the real portal door against the fake PostgREST; the page side (`dedSugRank_`, `dedSugHtml_`,
   `dedSuggest_` of public/mod/deduct.js) is RUN, on stand-ins for the form's row, the clock and the server. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const NOW = Date.parse('2026-11-27T09:00:00Z');
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['deduct'] };
const ROOT = new URL('..', import.meta.url).pathname;
const read = f => readFileSync(ROOT + f, 'utf8');

const reg = (id, name, role, zone, status = 'Active') => ({ id, name, role, zone, status, phone: '0712' + id.replace(/\D/g, '').padStart(6, '0'),
  account: '99' + id.replace(/\D/g, '').padStart(8, '0'), nida: '1980' + id.replace(/\D/g, '').padStart(16, '0'), bank: 'CRDB', residence: 'SECRET STREET' });
const book = (extra = []) => ({
  teams: [
    { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'GMO ONE', manager: null, credit: null, opm: null, recovery: null, expected: null, bike: null },
    { team: 'ILEMELA', zone: 'MWANZA', gmo: 'GMO TWO', manager: null, credit: null, opm: null, recovery: null, expected: null, bike: null },
    { team: 'NOZONE', zone: '', gmo: null, manager: 'NO ZONE MGR', credit: null, opm: null, recovery: null, expected: null, bike: null },
  ],
  access_codes: [{ code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['deduct'] }],
  roles: [], settings: [], audit_log: [],
  staff_registry: [
    reg('HMC-1', 'JUMA ALI BAKARI', 'Field Officer - KONGOWE', 'DAR CENTER'),
    reg('HMC-2', 'ASHA JUMA MOSHI', 'Field Officer - KONGOWE', 'DAR CENTER'),
    reg('HMC-3', 'JUMA HASSAN', 'Field Officer - ILEMELA', 'MWANZA'),
    reg('HMC-4', 'JUMA BAKARI LEFT', 'Field Officer - KONGOWE', 'DAR CENTER', 'Inactive'),        // sorts BEFORE JUMA HASSAN by name: only the STATUS order puts it last
    reg('HMC-5', 'JUMA ABDALLAH', 'Field Officer - KONGOWE', 'DAR CENTER'),
    ...extra,
  ],
});
const GMO = { code: 'G1', name: 'GMO ONE', role: 'GMO', teams: ['KONGOWE'], tabs: ['deduct'] };
const find = (db, user, q) => portalApi(db, user, 'dedStaffFind', { q }, NOW);

test('the search needs three characters, finds every word in any order, offers Active first and Inactive last, and sends back a name, a role, a zone and a flag and NOTHING else (Part 171)', async () => {
  const db = fakeDb(book());
  await assert.rejects(() => find(db, ADMIN, 'ju'), e => e.status === 400 && /3/.test(e.message), 'two characters are refused: the page never asks for fewer');
  await assert.rejects(() => find(db, ADMIN, '   '), e => e.status === 400);
  await assert.rejects(() => portalApi(db, ADMIN, 'dedStaffFind', {}, NOW), e => e.status === 400, 'no query at all');
  const a = await find(db, ADMIN, 'juma');
  assert.equal(a.on, true);
  assert.deepEqual(a.rows.slice(0, 4).map(r => r.name), ['ASHA JUMA MOSHI', 'JUMA ABDALLAH', 'JUMA ALI BAKARI', 'JUMA HASSAN'], 'Active staff first, in name order');
  assert.equal(a.rows.length, 5, 'and the staff who left is in the list');
  assert.deepEqual(a.rows[4], { id: 'HMC-4', name: 'JUMA BAKARI LEFT', role: 'Field Officer - KONGOWE', zone: 'DAR CENTER', active: false }, 'LAST (though its name sorts before JUMA HASSAN), marked as not active');
  assert.ok(a.rows.slice(0, 4).every(r => r.active === true));
  // every word, in any order
  assert.deepEqual((await find(db, ADMIN, 'ali juma')).rows.map(r => r.id), ['HMC-1'], 'the words "ali juma" find JUMA ALI BAKARI whichever way round they were typed');
  assert.deepEqual((await find(db, ADMIN, 'bakari  ali')).rows.map(r => r.id), ['HMC-1'], 'blanks run together');
  assert.deepEqual((await find(db, ADMIN, 'ASHA')).rows.map(r => r.id), ['HMC-2'], 'upper or lower case is the same');
  assert.deepEqual((await find(db, ADMIN, 'zzzz')).rows, [], 'nobody: an empty list, not an error');
  // PRIVACY: the answer is exactly these five keys, and none of what else the registry holds is anywhere in it
  for (const r of a.rows) assert.deepEqual(Object.keys(r), ['id', 'name', 'role', 'zone', 'active']);
  const wire = JSON.stringify(a);
  for (const secret of ['SECRET STREET', 'CRDB', '0712', '1980', '9900000']) assert.ok(!wire.includes(secret), 'no ' + secret + ' leaves the server');
});

test('a % or _ typed in the box is a character, never a wildcard (it must not list the whole registry)', async () => {
  const db = fakeDb(book([reg('HMC-9', '100% SURE', 'Field Officer', 'DAR CENTER')]));
  assert.deepEqual((await find(db, ADMIN, '%%%')).rows, [], 'three percent signs match nobody');
  assert.deepEqual((await find(db, ADMIN, '___')).rows, [], 'three underscores match nobody');
  assert.deepEqual((await find(db, ADMIN, '100%')).rows.map(r => r.id), ['HMC-9'], 'a real percent sign in a name is found');
  assert.deepEqual((await find(db, ADMIN, '\\\\\\')).rows, [], 'backslashes are characters too');
});

test('who may see whom is the advance desk\'s own rule, asked of the database: an admin every zone, a code over some teams the zones of those teams, a code whose teams carry no zone nobody, said (Part 171)', async () => {
  const db = fakeDb(book());
  const all = await find(db, ADMIN, 'juma');
  assert.ok(all.rows.some(r => r.zone === 'MWANZA'), 'the admin reads every zone');
  const g = await find(fakeDb(book()), GMO, 'juma');
  assert.deepEqual([...new Set(g.rows.map(r => r.zone))], ['DAR CENTER'], 'a GMO of KONGOWE reads KONGOWE\'s zone only');
  assert.ok(!g.rows.some(r => r.id === 'HMC-3'), 'the Mwanza officer is not offered');
  // the filter is at the DATABASE: the query carries the zones (a filter applied after the rows arrive is a download)
  const seen = []; const d = fakeDb(book()); const f = d.from.bind(d);
  d.from = tbl => { const b = f(tbl); if (tbl === 'staff_registry') { const i = b.in.bind(b); b.in = (k, v) => { seen.push([k, v]); return i(k, v); }; } return b; };
  await find(d, GMO, 'juma');
  assert.deepEqual(seen, [['zone', ['DAR CENTER']]], 'the zone list is sent to the database');
  const none = await find(fakeDb(book()), { code: 'M', name: 'NO ZONE MGR', role: 'MANAGER', teams: ['NOZONE'], tabs: ['deduct'] }, 'juma');
  assert.equal(none.noZone, true); assert.deepEqual(none.rows, []);
  assert.match(none.note, /zone/i, 'a person whose teams carry no zone is TOLD why the list is empty (silence reads as "nobody matches")');
  assert.match(none.note, /by hand|kwa mkono/i, 'and that the name can still be typed');
});

test('the cap is asked at the database (limit + 1), a longer list says it was cut, and a list of exactly the cap does not (Part 171)', async () => {
  const many = n => Array.from({ length: n }, (_, i) => reg('HMC-' + (100 + i), 'ZAMDA NUMBER ' + String(i).padStart(3, '0'), 'Field Officer', 'DAR CENTER'));
  const lim = []; const d = fakeDb(book(many(40))); const f = d.from.bind(d);
  d.from = tbl => { const b = f(tbl); if (tbl === 'staff_registry') { const l = b.limit.bind(b); b.limit = n => { lim.push(n); return l(n); }; } return b; };
  const r = await find(d, ADMIN, 'zamda');
  assert.deepEqual(lim, [26], 'the database is asked for 26 rows, never the whole registry');
  assert.equal(r.rows.length, 25); assert.equal(r.capped, true);
  assert.equal(r.rows[0].name, 'ZAMDA NUMBER 000', 'name order');
  const exact = await find(fakeDb(book(many(25))), ADMIN, 'zamda');
  assert.equal(exact.rows.length, 25); assert.equal(exact.capped, false, 'exactly the cap is not "cut"');
});

test('a database without the HR tables says so and fails nothing; the door is gated on the deduction tab; a view-only admin may search; nothing is audited (Part 171)', async () => {
  const miss = await find(fakeDb(book(), { missingTables: ['staff_registry'] }), ADMIN, 'juma');
  assert.equal(miss.on, false); assert.deepEqual(miss.rows, []); assert.match(miss.note, /RUN-ME-044/, 'the file to run is named');
  await assert.rejects(() => find(fakeDb(book()), { code: 'X', name: 'X', role: 'GMO', teams: ['KONGOWE'], tabs: ['dashboard'] }, 'juma'), e => e.status === 403, 'a person without the deduction tab is refused');
  const ro = await find(fakeDb(book()), { ...ADMIN, code: 'AUD', readOnly: true }, 'juma');
  assert.equal(ro.on, true, 'a view-only code reads the list: it is a read');
  const db = fakeDb(book()); await find(db, ADMIN, 'juma');
  assert.deepEqual(db._dump('audit_log'), [], 'a search leaves no audit line: it writes nothing');
});

test('THE COST: one read of one table for a code over every team; for a code over some, the memoised teams read every screen already makes, then the registry once; nothing on /api/upload or /api/call (CLAUDE.md section 1)', async () => {
  const mk = () => { const names = []; const d = fakeDb(book()); const f = d.from.bind(d); d.from = tbl => { names.push(tbl); return f(tbl); }; return { d, names }; };
  const a = mk(); await find(a.d, ADMIN, 'juma');
  assert.deepEqual(a.names, ['staff_registry'], 'an admin\'s search reads the registry and nothing else: no teams, no codes');
  const g = mk(); await find(g.d, GMO, 'juma');
  assert.deepEqual(g.names.filter(t => t === 'staff_registry'), ['staff_registry'], 'a GMO: the registry once');
  assert.ok(g.names.every(t => ['teams', 'access_codes', 'staff_registry'].includes(t)), 'and only the teams-and-codes read every screen makes: ' + g.names.join(','));
  const before = g.names.length; await find(g.d, GMO, 'asha');
  assert.deepEqual(g.names.slice(before), ['staff_registry'], 'the next search of the same person costs the registry read alone: the teams read is kept');
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/call-core.js']) assert.ok(!/dedStaffFind/.test(read(f)), f + ' knows nothing of the registry search (the upload of the staff registry FILE is another thing: it writes, this reads)');
  const core = read('api/_lib/portal-core.js');
  // Widened in handbook Part 222 to serve the imprest request form's own STAFF scope picker, in Part 265 to serve the Recommendations tab's person picker and in Part 267 to serve the Hope Admin
  // tab's promotion case form -- one HR search, four tabs, never a second definition of it.
  assert.match(core, /dedStaffFind: \['deduct', 'impreq', 'recomm', 'hopeadmin'\]/, 'FN_TAB names exactly the four tabs');
  assert.ok(!/dedStaffFind/.test(read('api/_lib/audit.js')), 'a read is not audited');
});

/* ---- THE PAGE: the helpers of public/mod/deduct.js, RUN ---- */
const SRC = read('public/mod/deduct.js');
const fn = (name, args) => { const m = new RegExp('function ' + name + '\\(' + args + '\\)\\{[\\s\\S]*?\\n\\}\\n').exec(SRC); assert.ok(m, name + ' is in the deduction module'); return m[0]; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pause = /var DED_SUG_PAUSE_MS_ = (\d+);/.exec(SRC);
const make = (srv, clock) => new Function('esc', 'srv', 'setTimeout', 'clearTimeout',
  pause[0] + '\n' + fn('dedSugRank_', 'rows, team') + fn('dedSugHtml_', 'r, rows') + fn('dedSuggest_', 'row, teamOf') + '\nreturn { dedSugRank_, dedSugHtml_, dedSuggest_ };')(esc, srv, clock.set, clock.clear);

/** A clock the test moves by hand, so "one pause makes one request" is measured and not waited for. */
const manual = () => { let t = 0, id = 0; const q = new Map();
  return { set: (f, ms) => { q.set(++id, { f, at: t + ms }); return id; }, clear: i => q.delete(i),
    advance(ms) { t += ms; for (const [i, x] of [...q]) if (x.at <= t) { q.delete(i); x.f(); } } }; };
const flush = () => new Promise(r => setImmediate(r));
const mkRow = () => { const box = { innerHTML: '', style: { display: 'none' }, getAttribute: () => null }, inp = { value: '' }, taken = { focus() { this.focused = true; } };
  const els = { '.dsName': inp, '.ded-sug': box, '.dsTaken': taken }; return { row: { querySelector: s => els[s] || null }, inp, box, taken }; };

test('page: the staff of the team picked on the form come first, the rest keep their order; markup in a name or role is shown, never run; Inactive is marked; every state says what it is (Part 171)', () => {
  const m = make(() => Promise.resolve({}), manual());
  const rows = [{ name: 'A', role: 'Field Officer - ILEMELA', zone: 'MWANZA', active: true }, { name: 'B', role: 'Field Officer - KONGOWE', zone: 'DAR CENTER', active: true },
    { name: 'C', role: 'field officer - kongowe', zone: 'DAR CENTER', active: false }, { name: 'D', role: '', zone: '', active: true }];
  assert.deepEqual(m.dedSugRank_(rows, 'KONGOWE').map(r => r.name), ['B', 'C', 'A', 'D'], 'the team\'s staff first (any case), then the others in the order they came');
  assert.deepEqual(m.dedSugRank_(rows, '').map(r => r.name), ['A', 'B', 'C', 'D'], 'no team picked: as they came');
  assert.deepEqual(m.dedSugRank_(null, 'X'), [], 'nothing is an empty list');
  const html = m.dedSugHtml_({ on: true, rows, capped: true }, m.dedSugRank_(rows, 'KONGOWE'));
  assert.equal((html.match(/class="dsPick"/g) || []).length, 4, 'one button for each');
  assert.deepEqual([...html.matchAll(/data-i="(\d+)"/g)].map(x => x[1]), ['0', '1', '2', '3'], 'the index of a button is its place in the RANKED list, which is what a tap reads back');
  assert.match(html, /<b>C<\/b>[^<]*<span[^>]*>field officer - kongowe · DAR CENTER · Inactive<\/span>/, 'a staff who has left is marked');
  assert.match(html, /Keep typing to narrow/, 'a cut list says so');
  const hostile = m.dedSugHtml_({ on: true, rows: [{ name: '<img src=x onerror=alert(1)>', role: '"><script>x</script>', zone: '&', active: true }] }, [{ name: '<img src=x onerror=alert(1)>', role: '"><script>x</script>', zone: '&', active: true }]);
  assert.ok(!/<img|<script/i.test(hostile), 'markup is escaped: ' + hostile);
  assert.match(m.dedSugHtml_({ on: true, rows: [] }, []), /No match in HR's registry — you can still type the name by hand/, 'no match: said, and the way on is said');
  assert.match(m.dedSugHtml_({ on: false, note: 'RUN-ME-044 first' }, []), /RUN-ME-044 first/, 'a book without the HR tables: the server\'s own words');
  assert.match(m.dedSugHtml_({ on: true, noZone: true, rows: [], note: 'Your teams carry no zone' }, []), /Your teams carry no zone/, 'a viewer with no zone: why the list is empty');
});

test('page: nothing is asked under three characters, one pause makes ONE request for the last text, a late answer never paints over a later one, a failure SAYS so, a tap fills the name exactly and moves to the amounts, Escape closes (Part 171)', async () => {
  const calls = []; let release = [];
  const srv = (fnName, args) => { calls.push([fnName, args.q]); return new Promise((res, rej) => release.push({ res, rej, q: args.q })); };
  const clock = manual(), m = make(srv, clock);
  const { row, inp, box, taken } = mkRow();
  let team = '';
  m.dedSuggest_(row, () => team);
  // under three characters: nothing is asked, the box stays shut
  inp.value = 'ju'; inp.oninput(); clock.advance(5000);
  assert.deepEqual(calls, []); assert.equal(box.style.display, 'none');
  // typing on inside one pause: ONE request, for the last text
  inp.value = 'jum'; inp.oninput(); clock.advance(100); inp.value = 'juma'; inp.oninput(); clock.advance(100); inp.value = 'juma a'; inp.oninput();
  assert.deepEqual(calls, [], 'still inside the pause: nothing asked');
  clock.advance(Number(pause[1]));
  assert.deepEqual(calls, [['dedStaffFind', 'juma a']], 'one request, the whole text, spaces run together');
  // a second request is made, then the FIRST one answers late: it must not paint
  inp.value = 'juma ali'; inp.oninput(); clock.advance(Number(pause[1]));
  assert.equal(calls.length, 2);
  release[1].res({ on: true, rows: [{ name: 'JUMA ALI BAKARI', role: 'Field Officer - KONGOWE', zone: 'DAR CENTER', active: true }] }); await flush();
  assert.match(box.innerHTML, /JUMA ALI BAKARI/); assert.equal(box.style.display, 'block');
  release[0].res({ on: true, rows: [{ name: 'LATE ANSWER', role: '', zone: '', active: true }] }); await flush();
  assert.ok(!/LATE ANSWER/.test(box.innerHTML), 'a late answer for an older text never paints over the newer one');
  // a tap on a suggestion: the name EXACTLY as HR spells it, the box shut, the amounts focused
  const btn = { getAttribute: k => (k === 'data-i' ? '0' : null), parentNode: box };
  let prevented = false; box.onmousedown({ target: { getAttribute: () => null, parentNode: btn }, preventDefault() { prevented = true; } });
  assert.equal(inp.value, 'JUMA ALI BAKARI'); assert.equal(box.style.display, 'none'); assert.equal(box.innerHTML, ''); assert.equal(taken.focused, true);
  assert.equal(prevented, true, 'the press does not take the focus off the box before the name is filled');
  // a tap that is not on a suggestion does nothing (the note lines are not buttons)
  inp.value = 'zzz'; box.onclick({ target: box, preventDefault() {} }); assert.equal(inp.value, 'zzz');
  // a request that FAILS: the box says so (silence would read as "nobody matches"), the name can still be typed
  inp.value = 'asha'; inp.oninput(); clock.advance(Number(pause[1]));
  release[2].rej(new Error('boom')); await flush();
  assert.match(box.innerHTML, /HR's list is not available now/); assert.equal(box.style.display, 'block');
  // shortening the text back under three characters shuts the box and drops what is on its way
  inp.value = 'ash'; inp.oninput(); clock.advance(Number(pause[1])); inp.value = 'as'; inp.oninput();
  release[3].res({ on: true, rows: [{ name: 'TOO LATE', role: '', zone: '', active: true }] }); await flush();
  assert.equal(box.style.display, 'none'); assert.ok(!/TOO LATE/.test(box.innerHTML), 'an answer that arrives after the text was shortened paints nothing');
  // the team on the form is read at the moment the answer comes (the person may pick it after typing the name)
  team = 'KONGOWE'; inp.value = 'bakar'; inp.oninput(); clock.advance(Number(pause[1]));
  release[4].res({ on: true, rows: [{ name: 'OTHER', role: 'Field Officer - ILEMELA', zone: 'MWANZA', active: true }, { name: 'MINE', role: 'Field Officer - KONGOWE', zone: 'DAR CENTER', active: true }] }); await flush();
  assert.ok(box.innerHTML.indexOf('MINE') < box.innerHTML.indexOf('OTHER'), 'the picked team\'s staff first');
  // Escape closes it
  inp.onkeydown({ key: 'Escape' }); assert.equal(box.style.display, 'none');
});

test('page: the form wires every accused-staff row, the first and each one added, once; the box is autocomplete-off and every typed name is still accepted (Part 171)', () => {
  const form = /function dedNew\(\)\{[\s\S]*?\n\}\n/.exec(SRC)[0];
  assert.match(form, /class="dsName"[^>]*autocomplete="off"/, 'the browser\'s own history list does not cover ours');
  assert.match(form, /<div class="ded-sug" style="display:none;/, 'a closed box under every name');
  assert.match(form, /var wireSug = function\(\)\{[\s\S]*?getAttribute\('data-sug'\)[\s\S]*?dedSuggest_\(el, teamOf\)/, 'each row is wired once (a mark on the row), with the team read from the form');
  assert.match(form, /wireStaff\(\); wireCust\(\); wireSug\(\);/, 'the first row at the start');
  assert.match(form, /insertAdjacentHTML\('beforeend', staffRow\(nStaff\+\+\)\); wireStaff\(\); wireSug\(\);/, 'and every row added');
  // typed names are still accepted: the save reads the box and nothing else decides a name
  assert.match(form, /name: el\.querySelector\('\.dsName'\)\.value\.trim\(\)/, 'the name saved is what is in the box, picked or typed');
});
