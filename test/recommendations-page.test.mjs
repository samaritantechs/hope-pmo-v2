/* THE RECOMMENDATIONS PAGE (handbook Part 265) -- the module public/mod/recomm.js is RUN here in an empty window against stand-ins for the core page's helpers, with the
   REAL answers of the real portal door (test/recommendations.test.mjs holds the server's side).

     "new 'Recommendations' tab: a designated staff picks a person/zone/team, logs weaknesses by checkbox+comment, feeds points and training needs."
                                                                                                                       -- the owner, 12 Dec 2026, the tasking, item 17

   What is held:
     - the module is plain ES5 (the Android app's older web views read it) and defines the screen;
     - opening the screen asks the server ONCE; the head carries the figures, the "New recommendation" button (inline, so a repaint cannot lose it) only when the server says the
       person may log, and the Training needs card; a table that is not there, or a viewer with no zone, is told and handed no button;
     - the form: one number (`sid`) for each OPENING, sent with every press, so a double tap or a retry is one entry; nothing is sent without a pick and a tick; a refusal is said and
       the button is given back; a person is found with HR's own search after a pause of three letters, and a late answer never paints over a later one;
     - an entry's details, and the take-back button only when the server said the person may;
     - everything a name, a box or a comment says is drawn as TEXT.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { fakeDb } from './fake-db.mjs';
import { findWords, STAFF_WORDS } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { RECOMM_DEFAULT_BOXES: W } = await import('../api/_lib/recommendations.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'public/mod/recomm.js'), 'utf8');
const require = createRequire(import.meta.url);

const NOW = Date.parse('2026-12-21T09:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const iso = ms => new Date(ms).toISOString();

const team = (name, zone, gmo) => ({ team: name, zone, team_code: 'TC-' + name + '-77', gmo, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null });
const person = (id, name, role, zone, status = 'Active') => ({ id, name, role, zone, status });
const GMO = { code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['recomm'] };
const VIEW = { code: 'ZQ-VW-0002', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['recomm'], readOnly: true };
const NOZONER = { code: 'ZQ-NZ-0004', name: 'NO ZONE LEADER', role: 'MANAGER', teams: ['NOZONE'], tabs: ['recomm'] };
let seq = 0;
const entry = (o = {}) => ({ id: 'E' + (++seq), created_at: iso(NOW - DAY), subject_kind: 'person', subject_id: 'S1', subject_name: 'ASHA ALI', subject_role: 'Field Officer - KONGOWE', zone: 'DAR EAST', team: 'KONGOWE',
  weaknesses: [W[0], W[3]], remarks: 'Late to the field', logged_by: 'GRACE GMO', logged_role: 'GMO', status: 'active', withdrawn_by: null, withdrawn_at: null, ...o });
const book = (over = {}) => ({
  settings: [], audit_log: [], access_codes: [{ code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['recomm'] }],
  teams: [team('KONGOWE', 'DAR EAST', 'GRACE GMO'), team('MBEZI', 'DAR EAST', 'GRACE GMO'), team('TEGETA', 'DAR WEST', 'WANDA GMO'), team('NOZONE', null, null)],
  staff_registry: [person('S1', 'ASHA ALI', 'Field Officer - KONGOWE', 'DAR EAST'), person('S2', 'BAKARI JUMA', 'Field Officer - MBEZI', 'DAR EAST'), person('S5', 'ELIZA NDOSI', 'Field Officer - KONGOWE', 'DAR EAST', 'Inactive'),
    person('S7', 'ASHANTI <B>BOLD</B>', 'Field Officer - MBEZI', 'DAR EAST'), person('S8', 'GRACE GMO', 'GMO', 'DAR EAST')],
  recommendations: [], ...over,
});
/** The table's own `created_at default now()`, which the fake database does not keep. */
const mkdb = (over = {}, opts = {}) => {
  const db = fakeDb(book(over), opts);
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name === 'recommendations') { const up = q.upsert.bind(q); q.upsert = (rows, o) => up((Array.isArray(rows) ? rows : [rows]).map(r => ({ created_at: iso(NOW), ...r })), o); }
    return q;
  };
  return db;
};
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));

/** The module run in an empty window, with stand-ins for what the core page gives it, a small stand-in for the form's elements (made from the drawer's own html),
    and a clock the test turns by hand. `answer(fn, args)` may say what the server answers (default: the real door, as `user`). */
function load(db, user, opts) {
  opts = opts || {};
  const calls = [], toasts = [], drawers = [], renders = [], confirms = [], timers = [];
  const els = {};
  let ticks = [];
  const made = html => {
    for (const k of Object.keys(els)) delete els[k];
    ticks = [];
    const ids = [...html.matchAll(/\bid="([A-Za-z0-9_]+)"/g)].map(m => m[1]);
    for (const id of ids) {
      const el = { id, value: '', style: {}, innerHTML: '', disabled: false, onclick: null, onchange: null, oninput: null, onkeydown: null, onmousedown: null, focus() {} };
      if (id === 'rcKind' || id === 'rcTeam' || id === 'rcZone') {
        const from = html.indexOf('id="' + id + '"');
        const m = /<option value="([^"]*)"/.exec(html.slice(from));
        el.value = m ? unesc(m[1]) : '';
      }
      els[id] = el;
    }
    for (const m of html.matchAll(/class="rcTick" value="([^"]*)"/g)) ticks.push({ checked: false, value: unesc(m[1]) });
  };
  const win = {
    S: { args: {}, filters: {}, view: 'recomm' }, VIEWS: {}, HEAD: '', ONROW: 'unset',
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    col: (key, label, kind) => ({ key, label, kind }),
    kpi: (label, value, sub, cls) => '<kpi>' + label + '|' + value + '|' + (sub || '') + '|' + (cls || '') + '</kpi>',
    srv: (fn, args) => {
      calls.push([fn, J(args)]);
      if (opts.answer) { const a = opts.answer(fn, args); if (a !== undefined) return a instanceof Error ? Promise.reject(a) : Promise.resolve(a); }
      return portalApi(db, user, fn, args || {}, NOW);
    },
    toast: (m, bad) => toasts.push([m, !!bad]),
    drawer: h => { drawers.push(h); made(h); },
    closeDrawer: () => drawers.push('closed'),
    render: o => renders.push(o || {}),
    confirm: m => { confirms.push(m); return opts.confirm === undefined ? true : opts.confirm; },
    setTimeout: (fn, ms) => { timers.push({ fn, ms, live: true }); return timers.length; },
    clearTimeout: id => { if (timers[id - 1]) timers[id - 1].live = false; },
    document: { getElementById: id => els[id] || null, querySelectorAll: sel => (sel === '.rcTick' ? ticks : []) },
  };
  vm.createContext(win);
  vm.runInContext(SRC, win);
  /** Let the pause end: run every live timer. Then let the answers arrive. */
  const pause = async () => { for (const t of timers.splice(0)) if (t.live) t.fn(); for (let i = 0; i < 8; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); };
  const tick = (...labels) => { for (const t of ticks) t.checked = labels.includes(t.value); };
  return { win, calls, toasts, drawers, renders, confirms, timers, els, pause, tick, ticks: () => ticks };
}
const settle = () => new Promise(r => setImmediate(r));
const lastDrawer = h => h.drawers.filter(d => d !== 'closed').pop();

test('THE MODULE IS PLAIN ES5 (the Android app\'s older web views read it) and defines the screen and its helpers', () => {
  require('acorn').parse(SRC, { ecmaVersion: 5 });
  const h = load(mkdb(), GMO);
  assert.equal(typeof h.win.VIEWS.recomm, 'function');
  for (const f of ['rcNew_', 'rcRow_', 'rcTakeBack_', 'rcNeedsCard_', 'rcFindWire_', 'rcFoundHtml_']) assert.equal(typeof vm.runInContext('typeof ' + f, h.win) === 'string' && vm.runInContext('typeof ' + f, h.win), 'function', f);
});

test('OPENING THE SCREEN asks the server ONCE; the head has the figures, the button (inline) and the Training needs card; the rows are the entries', async () => {
  const db = mkdb({ recommendations: [
    entry({ id: 'A' }), entry({ id: 'B', subject_id: 'S2', subject_name: 'BAKARI JUMA', weaknesses: [W[0]], logged_by: 'MUSA MANAGER', created_at: iso(NOW - 2 * DAY) }),
    entry({ id: 'C', subject_kind: 'team', subject_id: null, subject_name: 'KONGOWE', subject_role: null, weaknesses: [W[5]], created_at: iso(NOW - 3 * DAY) }),
  ] });
  const h = load(db, GMO);
  await h.win.VIEWS.recomm();
  assert.deepEqual(h.calls.map(c => c[0]), ['recommMine'], 'one request and no other');
  assert.deepEqual(h.calls[0][1], {});
  const head = h.win.HEAD;
  assert.match(head, /<kpi>Mapendekezo \/ Recommendations\|3\|siku 90 \/ last 90 days/);
  assert.match(head, /<kpi>Watu \/ People\|2\|/); assert.match(head, /<kpi>Timu \/ Teams\|1\|/); assert.match(head, /<kpi>Zone \/ Zones\|0\|/);
  assert.match(head, /<button class="btn" type="button" onclick="return rcNew_\(\)">\+ Pendekezo jipya \/ New recommendation<\/button>/, 'a head button is wired inline: it survives a repaint');
  assert.match(head, /id="rcNeeds"/);
  assert.match(head, /Mahitaji ya mafunzo \/ Training needs/);
  assert.match(head, /<td>Simu za portfolio ni chache \/ Too few portfolio calls<\/td><td>2<\/td><td>0<\/td><td>0<\/td><td>2<\/td>/, 'the first weakness: two people, two entries');
  assert.match(head, /Haibadilishi pointi wala malipo.*changes no points and no pay/s, 'the card says it changes no points');
  assert.deepEqual(h.win.S.rows.map(r => r.id), ['A', 'B', 'C'], 'the rows are the entries, newest first');
  assert.equal(typeof h.win.ONROW, 'function'); assert.equal(h.win.ONROW.name, 'rcRow_');
  const cols = h.win.S.cols;
  assert.deepEqual(J(cols.map(c => c.key)), ['created_at', 'name', 'kind', 'role', 'zone', 'weaknesses', 'remarks', 'by']);
  const row = h.win.S.rows[0];
  const get = k => cols.find(c => c.key === k).get ? cols.find(c => c.key === k).get(row) : row[k];
  assert.equal(get('weaknesses'), W[0] + '; ' + W[3]);
  assert.equal(get('kind'), 'Mtu / Person');
  assert.equal(get('created_at'), '2026-12-20 09:00');
  for (const r of h.win.S.rows) for (const c of cols) if (c.get) assert.doesNotThrow(() => c.get(r), c.key);
  assert.match(h.win.S.foot, /3 mapendekezo \/ recommendations/);
});

test('THE BUTTON AND THE FORM COME FROM THE SERVER\'S WORD: a view-only code, a missing table and a viewer with no zone are handed none', async () => {
  const view = load(mkdb({ recommendations: [entry({ id: 'A' })] }), VIEW);
  await view.win.VIEWS.recomm();
  assert.ok(!/rcNew_/.test(view.win.HEAD), 'no button for a code that cannot send the form');
  assert.equal(view.win.S.rows.length, 1, 'but it reads the list');
  assert.equal(view.win.rcNew_(), false); assert.equal(view.drawers.length, 0, 'and the form cannot be opened by any other road');
  const miss = load(mkdb({}, { missingTables: ['recommendations'] }), GMO);
  await miss.win.VIEWS.recomm();
  assert.match(miss.win.HEAD, /db\/RUN-ME-128-recommendations\.sql/, 'the screen names the file');
  assert.ok(!/rcNew_/.test(miss.win.HEAD) && !/id="rcNeeds"/.test(miss.win.HEAD), 'no button and no needs card');
  assert.equal(miss.win.ONROW, null, 'no row opens');
  const nz = load(mkdb(), NOZONER);
  await nz.win.VIEWS.recomm();
  assert.match(nz.win.HEAD, /hazina zone.*carry no zone/s);
  assert.ok(!/rcNew_/.test(nz.win.HEAD) && !/id="rcNeeds"/.test(nz.win.HEAD));
});

test('A SCREEN WITH NOTHING LOGGED SAYS SO, and a figure is never drawn as undefined', async () => {
  const h = load(mkdb(), GMO);
  await h.win.VIEWS.recomm();
  assert.match(h.win.HEAD, /Hakuna mapendekezo bado.*Nothing is logged yet/s);
  assert.ok(!/undefined|NaN|null/.test(h.win.HEAD), 'no stray word in the head: ' + h.win.HEAD.slice(0, 200));
  assert.deepEqual(h.win.S.rows, []);
});

test('THE LIST SAYS WHEN IT SHOWS THE NEWEST ONLY: 100 of 130', async () => {
  const rows = []; for (let i = 0; i < 130; i++) rows.push(entry({ id: 'M' + i, created_at: iso(NOW - 60000 * (i + 1)) }));
  const h = load(mkdb({ recommendations: rows }), GMO);
  await h.win.VIEWS.recomm();
  assert.equal(h.win.S.rows.length, 100);
  assert.match(h.win.S.foot, /newest 100 of 130/);
});

test('ONE ENTRY\'S DRAWER: the details drawn as TEXT; the take-back button only when the server said so; a taken-back entry asks first and says what happened', async () => {
  const db = mkdb({ recommendations: [entry({ id: 'MINE', remarks: '<img src=x onerror=alert(1)> & "quoted"', subject_name: 'ASHA <I>ALI</I>' }), entry({ id: 'HERS', logged_by: 'MUSA MANAGER' })] });
  const h = load(db, GMO);
  await h.win.VIEWS.recomm();
  const mine = h.win.S.rows.find(r => r.id === 'MINE'), hers = h.win.S.rows.find(r => r.id === 'HERS');
  h.win.ONROW(mine);
  const d = lastDrawer(h);
  assert.ok(!/<img |<I>/.test(d), 'nothing a person typed is drawn as markup: ' + d.slice(0, 300));
  assert.match(d, /&lt;img src=x onerror=alert\(1\)&gt; &amp; &quot;quoted&quot;/);
  assert.match(d, /Aliyeandika \/ Logged by<\/span><b>GRACE GMO · GMO/);
  assert.match(d, /onclick="return rcTakeBack_\('MINE'\)"/, 'her own entry has the button');
  h.win.ONROW(hers);
  assert.ok(!/rcTakeBack_/.test(lastDrawer(h)), 'another leader\'s entry has none: the server said she may not');
  // taking it back
  const no = load(db, GMO, { confirm: false });
  await no.win.VIEWS.recomm();
  assert.equal(no.win.rcTakeBack_('MINE'), false);
  assert.equal(no.confirms.length, 1); assert.deepEqual(no.calls.map(c => c[0]), ['recommMine'], 'declined: nothing is sent');
  assert.equal(db._dump('recommendations').find(r => r.id === 'MINE').status, 'active');
  h.win.rcTakeBack_('MINE');
  await h.pause();
  assert.deepEqual(h.calls.slice(-1)[0], ['recommWithdraw', { key: 'MINE' }]);
  assert.equal(db._dump('recommendations').find(r => r.id === 'MINE').status, 'withdrawn');
  assert.match(h.toasts.slice(-1)[0][0], /limerudishwa.*taken back/s); assert.equal(h.toasts.slice(-1)[0][1], false);
  assert.equal(h.drawers.slice(-1)[0], 'closed'); assert.deepEqual(J(h.renders.slice(-1)[0]), { force: true }, 'the screen is read again');
  const gone = load(db, GMO);
  gone.win.rcTakeBack_('MINE');                                    // already taken back
  await gone.pause();
  assert.match(gone.toasts.slice(-1)[0][0], /NOT taken back/); assert.equal(gone.toasts.slice(-1)[0][1], true);
});

test('THE FORM: the boxes the server offered, the teams and zones it may pick, a comment; one number for each opening; nothing leaves without a pick and a tick', async () => {
  const db = mkdb({ settings: [{ key: 'RECOMMENDATION_WEAKNESSES', value: 'Late reports; Rude <b>to</b> customers' }] });
  const h = load(db, GMO);
  await h.win.VIEWS.recomm();
  h.win.rcNew_();
  const d = lastDrawer(h);
  assert.match(d, /Pendekezo jipya \/ New recommendation/);
  assert.equal([...d.matchAll(/class="rcTick"/g)].length, 2, 'the owner\'s own two boxes, not the twelve');
  assert.match(d, /value="Rude &lt;b&gt;to&lt;\/b&gt; customers"/, 'a box is drawn as text');
  assert.match(d, /<option value="KONGOWE">KONGOWE · DAR EAST<\/option><option value="MBEZI">MBEZI · DAR EAST<\/option>/);
  assert.ok(!/TEGETA/.test(d), 'a team outside the person\'s reach is not offered');
  assert.match(d, /<select id="rcZone"><option value="DAR EAST">DAR EAST<\/option><\/select>/);
  assert.match(d, /maxlength="300"/);
  assert.match(d, /haibadilishi malipo wala pointi.*changes no pay and no points/s);
  // the three kinds show their own picker
  assert.deepEqual([h.els.rcPersonBox.style.display, h.els.rcTeamBox.style.display, h.els.rcZoneBox.style.display], ['', 'none', 'none']);
  h.els.rcKind.value = 'team'; h.els.rcKind.onchange();
  assert.deepEqual([h.els.rcPersonBox.style.display, h.els.rcTeamBox.style.display, h.els.rcZoneBox.style.display], ['none', '', 'none']);
  h.els.rcKind.value = 'zone'; h.els.rcKind.onchange();
  assert.deepEqual([h.els.rcPersonBox.style.display, h.els.rcTeamBox.style.display, h.els.rcZoneBox.style.display], ['none', 'none', '']);
  // nothing leaves without a pick, and nothing without a tick
  const before = h.calls.length;
  h.els.rcKind.value = 'person'; h.els.rcKind.onchange();
  h.els.rcSave.onclick.call(h.els.rcSave);
  assert.match(h.toasts.slice(-1)[0][0], /Chagua mtu.*Choose a person/s); assert.equal(h.toasts.slice(-1)[0][1], true);
  h.els.rcKind.value = 'team'; h.els.rcKind.onchange();
  h.els.rcSave.onclick.call(h.els.rcSave);
  assert.match(h.toasts.slice(-1)[0][0], /angalau kisanduku kimoja.*Tick at least one/s);
  assert.equal(h.calls.length, before, 'nothing was sent');
  assert.equal(h.els.rcSave.disabled, false, 'the button is still there to press');
});

test('ONE PRESS OF SAVE IS ONE ENTRY: the same number goes with every press of one opening, a new opening makes a new one, and a refusal gives the button back', async () => {
  const db = mkdb();
  let refuseOnce = true;
  // the first press is refused, as it would be for a box taken off the list in Settings while the form was open: the button comes back and the retry carries the same number
  const h = load(db, GMO, { answer: fn => { if (fn === 'recommAdd' && refuseOnce) { refuseOnce = false; return new Error('Kisanduku hakipo tena kwenye orodha. / The box is no longer on the list.'); } return undefined; } });
  await h.win.VIEWS.recomm();
  h.win.rcNew_();
  h.els.rcKind.value = 'team'; h.els.rcKind.onchange();
  h.els.rcTeam.value = 'KONGOWE';
  h.tick(W[1], W[3]);
  h.els.rcWhy.value = 'Needs a visit';
  h.els.rcSave.onclick.call(h.els.rcSave);
  assert.equal(h.els.rcSave.disabled, true, 'switched off the instant it is pressed');
  await h.pause();
  assert.equal(h.els.rcSave.disabled, false, 'given back after a refusal');
  assert.match(h.toasts.slice(-1)[0][0], /NOT saved.*no longer on the list/s); assert.equal(h.toasts.slice(-1)[0][1], true);
  assert.equal(db._dump('recommendations').length, 0);
  h.els.rcSave.onclick.call(h.els.rcSave);
  await h.pause();
  const adds = h.calls.filter(c => c[0] === 'recommAdd');
  assert.equal(adds.length, 2);
  assert.equal(adds[0][1].sid, adds[1][1].sid, 'a retry is the same submission');
  assert.match(adds[0][1].sid, /^[A-Za-z0-9]+$/); assert.ok(adds[0][1].sid.length >= 10);
  assert.deepEqual({ ...adds[1][1], sid: 0 }, { kind: 'team', key: 'KONGOWE', weaknesses: [W[1], W[3]], remarks: 'Needs a visit', sid: 0 });
  assert.equal(db._dump('recommendations').length, 1);
  assert.match(h.toasts.slice(-1)[0][0], /limehifadhiwa.*saved/s); assert.equal(h.toasts.slice(-1)[0][1], false);
  assert.equal(h.drawers.slice(-1)[0], 'closed'); assert.deepEqual(J(h.renders.slice(-1)[0]), { force: true });
  // a second tap of the same opening writes nothing more (the server knows the number)
  h.els.rcSave.onclick.call(h.els.rcSave);
  await h.pause();
  assert.equal(db._dump('recommendations').length, 1, 'the same opening, pressed again: still one entry');
  // a new opening is a new submission
  h.win.rcNew_();
  h.els.rcKind.value = 'zone'; h.els.rcKind.onchange();
  h.tick(W[10]);
  h.els.rcSave.onclick.call(h.els.rcSave);
  await h.pause();
  const sids = h.calls.filter(c => c[0] === 'recommAdd').map(c => c[1].sid);
  assert.notEqual(sids[sids.length - 1], sids[0], 'a new opening makes a new number');
  assert.equal(db._dump('recommendations').length, 2);
});

test('A PERSON IS FOUND WITH HR\'S OWN SEARCH: nothing is asked under three letters, one ask after the pause with the whole text, only an active staff is offered, a pick fills the form', async () => {
  const db = mkdb();
  const h = load(db, GMO);
  await h.win.VIEWS.recomm();
  h.win.rcNew_();
  const find = h.els.rcFind;
  find.value = 'as'; find.oninput(); await h.pause();
  assert.ok(!h.calls.some(c => c[0] === 'dedStaffFind'), 'two letters ask nothing');
  assert.equal(h.els.rcFound.style.display, 'none');
  find.value = '  asha   ali '; find.oninput();
  assert.ok(!h.calls.some(c => c[0] === 'dedStaffFind'), 'not before the pause ends');
  await h.pause();
  assert.deepEqual(h.calls.filter(c => c[0] === 'dedStaffFind'), [['dedStaffFind', { q: 'asha ali' }]], 'one ask, the whole text, blanks run together');
  assert.equal(h.els.rcFound.style.display, 'block');
  assert.match(h.els.rcFound.innerHTML, /<b>ASHA ALI<\/b>/);
  // markup in a name is text
  find.value = 'ashanti'; find.oninput(); await h.pause();
  assert.ok(!/<B>BOLD<\/B>/.test(h.els.rcFound.innerHTML) && /ASHANTI &lt;B&gt;BOLD&lt;\/B&gt;/.test(h.els.rcFound.innerHTML), 'a name is drawn as text: ' + h.els.rcFound.innerHTML.slice(0, 200));
  // an Inactive staff is not offered
  find.value = 'eliza'; find.oninput(); await h.pause();
  assert.ok(!/ELIZA/.test(h.els.rcFound.innerHTML), 'an Inactive staff is not offered');
  // a pick fills the form and the save sends the registry id
  find.value = 'bakari'; find.oninput(); await h.pause();
  const btn = { getAttribute: n => (n === 'data-i' ? '0' : null), parentNode: h.els.rcFound };
  h.els.rcFound.onmousedown({ target: btn, preventDefault() {} });
  assert.match(h.els.rcPicked.innerHTML, /Umemchagua \/ Chosen: <b>BAKARI JUMA<\/b>/);
  assert.equal(h.els.rcPicked.style.display, 'block'); assert.equal(find.value, '', 'the search box is emptied');
  h.tick(W[5]);
  h.els.rcSave.onclick.call(h.els.rcSave);
  await h.pause();
  const add = h.calls.filter(c => c[0] === 'recommAdd').pop();
  assert.deepEqual({ ...add[1], sid: 0 }, { kind: 'person', key: 'S2', weaknesses: [W[5]], remarks: '', sid: 0 }, 'the registry id, never a typed name');
  assert.equal(db._dump('recommendations').length, 1);
  assert.equal(db._dump('recommendations')[0].subject_name, 'BAKARI JUMA');
});

test('A LATE ANSWER NEVER PAINTS OVER A LATER ONE, and a search that fails says so without breaking the form', async () => {
  const db = mkdb();
  const slow = [];
  const h = load(db, GMO, { answer: (fn, args) => { if (fn === 'dedStaffFind') return new Promise(res => slow.push([args.q, res])); return undefined; } });
  await h.win.VIEWS.recomm();
  h.win.rcNew_();
  h.els.rcFind.value = 'asha'; h.els.rcFind.oninput(); await h.pause();
  h.els.rcFind.value = 'bakari'; h.els.rcFind.oninput(); await h.pause();
  assert.deepEqual(slow.map(s => s[0]), ['asha', 'bakari']);
  slow[1][1]({ on: true, rows: [{ id: 'S2', name: 'BAKARI JUMA', role: 'Field Officer - MBEZI', zone: 'DAR EAST', active: true }] });
  await settle();
  assert.match(h.els.rcFound.innerHTML, /BAKARI JUMA/);
  slow[0][1]({ on: true, rows: [{ id: 'S1', name: 'ASHA ALI', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', active: true }] });
  await settle();
  assert.ok(!/ASHA ALI/.test(h.els.rcFound.innerHTML) && /BAKARI JUMA/.test(h.els.rcFound.innerHTML), 'the earlier question\'s answer came last and was ignored');
  const bad = load(db, GMO, { answer: fn => (fn === 'dedStaffFind' ? new Error('down') : undefined) });
  await bad.win.VIEWS.recomm();
  bad.win.rcNew_();
  bad.els.rcFind.value = 'asha'; bad.els.rcFind.oninput(); await bad.pause();
  assert.match(bad.els.rcFound.innerHTML, /haipatikani sasa.*not available now/s);
  assert.equal(typeof bad.els.rcSave.onclick, 'function', 'the rest of the form still works');
});

test('NOTHING THE PAGE DRAWS SAYS A WORD OF THE WRITE-OFF, and the page works out nothing: it sends what was ticked and draws what the server counted', async () => {
  assert.deepEqual(findWords(SRC, STAFF_WORDS), [], 'the module\'s own text');
  const h = load(mkdb({ recommendations: [entry({ id: 'A' })] }), GMO);
  await h.win.VIEWS.recomm();
  h.win.rcNew_();
  h.win.ONROW(h.win.S.rows[0]);
  for (const text of [h.win.HEAD, ...h.drawers.filter(d => d !== 'closed'), h.win.S.foot]) assert.deepEqual(findWords(text, STAFF_WORDS), [], 'what it draws says a word of the write-off');
  assert.ok(!/\bneedsOf\(|\bboxesOf\(|\bcheckTicks\(|\btotalsOf\(/.test(SRC), 'the page does not count or check: the server does');
  assert.ok(!/localStorage|sessionStorage/.test(SRC), 'nothing is kept on the device');
});
