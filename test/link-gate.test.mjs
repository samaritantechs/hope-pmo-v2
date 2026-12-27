/* THE LINK RULE: ROLES THAT DO NOT COME IN THROUGH THE WEB LINK (handbook Part 182; api/_lib/link-gate.js).

     "The hope-pmo vercel dashboard link leaked. Now I need in settings to select roles that can access system only through app. As you know
      all field officers are intended to use app only for calls supervision. But office staff use both app and web interfaces. Now everyone
      must access system even officers the problem is accessing from where."
     "I want to choose roles that cant access the sytem nor app through link - so detect that at login"            -- the owner, 30 Nov 2026

   This is an access rule on a live system, and its worst failure is not a browser that gets in: it is an officer in the INSTALLED APP who is
   turned away, or an upload or a call request that is slowed. So what is held here, in this order of importance:

     - nothing picked (the default) changes nothing for anybody, anywhere;
     - the installed app is never turned away: the page's own word, and for a page from before this rule the handset id only the app's bridge
       makes and the web view's own mark;
     - whoever can open Settings is never turned away (they are the ones who can undo it);
     - /api/upload is not asked this at all; on /api/call the INSTALLED APP is never asked anything that reads (a string test of what its own request
       says, and it is through): the boot makes NO read it did not make before, an installed app that signs in makes none, and its lists and its
       sync make exactly the trips they made;
     - a picked role in a browser IS turned away, at the portal's sign-in, at every portal door, at HOPE Calls' sign-in and boot,
       in words that name the app; and a browser that was ALREADY IN is put out at its next list or its next ping ("so even already logged in
       roles, if i add them at app only they'll get kicked out from web access" -- the owner, the same day);
     - the Settings functions: admin only, audited, refused to a view-only code, never a role that can open Settings, never a name that is no role. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const G = await import('../api/_lib/link-gate.js');
const LP = await import('../api/_lib/lost-phone.js');
const { supabase } = await import('../api/_lib/supabase.js');
const { pickRoleTabs, FIELD_OFFICER_ROLE } = await import('../api/_lib/auth.js');
const { clearSystemOpenCache, SystemClosedError } = await import('../api/_lib/system-gate.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const meHandler = (await import('../api/me.js')).default;
const portalHandler = (await import('../api/portal.js')).default;
const dashboardHandler = (await import('../api/dashboard.js')).default;
const callHandler = (await import('../api/call.js')).default;
const uploadHandler = (await import('../api/upload.js')).default;

const NOW = Date.UTC(2026, 10, 30, 9, 0, 0);
const APP_ID = 'a0123456789abcdef';                 // the shape the app's bridge has made since its first build
const WEB_ID = 'wlq2x9k3abc12de9';                  // the shape the call page makes in a browser
const UA_CHROME = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const UA_WEBVIEW = 'Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36';
const UA_DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const WEB = { via: 'web', ua: UA_CHROME };
const APP = { via: 'app', ua: UA_WEBVIEW };
const OLD_APP_PAGE = { ua: UA_WEBVIEW };            // a page from before the rule, inside the installed app: it says nothing; the web view's mark speaks
const OLD_WEB_PAGE = { ua: UA_CHROME };             // a page from before the rule, in a browser

const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings', 'dashboard'] };
const GMO = { code: 'GMO1', name: 'A GMO', role: 'GMO', teams: ['KONGOWE'], tabs: ['dashboard', 'followup'] };
const OFFICER = { code: 'KON123', name: 'KONGOWE \u00B7 F.O', role: FIELD_OFFICER_ROLE, teams: ['KONGOWE'], tabs: ['followup'], teamCode: true };
const AUDITOR = { code: 'AUD1', name: 'AN AUDITOR', role: 'AUDITOR', teams: null, tabs: ['dashboard', 'settings', 'audit'], readOnly: true };

function tables(picked, extra = {}) {
  return {
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }].concat(picked === undefined ? [] : [{ key: G.LINK_KEY, value: typeof picked === 'string' ? picked : JSON.stringify(picked) }]),
    teams: [
      { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'A GMO', manager: 'BOB M', bike: null, team_code: 'KON123' },
      { team: 'MBAGALA', zone: 'DAR CENTER', gmo: null, manager: null, bike: null, team_code: 'MBA456' },
    ],
    access_codes: [
      { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [] },
      { code: 'GMO1', name: 'A GMO', role: 'GMO', teams: ['KONGOWE'], tabs: ['dashboard'] },
      { code: 'COL1', name: 'CATHERINE C', role: 'PMO COLLECTION', teams: ['KONGOWE'], tabs: [] },
      { code: 'BOSS1', name: 'A BOSS', role: 'OPERATIONS', teams: [], tabs: [] },
      { code: 'AUD1', name: 'AN AUDITOR', role: 'AUDITOR', teams: [], tabs: [] },
    ],
    roles: [
      { role: 'GMO', tabs: ['dashboard', 'followup'] },
      { role: 'PMO COLLECTION', tabs: ['followup'] },
      { role: 'OPERATIONS', tabs: ['dashboard', 'settings'] },          // a role ticked for Settings: it can undo the rule, so the rule never stops it
      { role: 'FIELD OFFICER', tabs: ['followup', 'upload'] },
    ],
    call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
    demand_notices: [], loans: [], received_payments: [], audit_log: [],
    staff_registry: [
      { id: 'ST001/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE' },
      { id: 'ST002/2026', name: 'ASHA JUMA', phone: '0712000001', status: 'Active', role: 'Field Officer - KONGOWE' },
      { id: 'ST003/2026', name: 'OMARI R', phone: '0712000002', status: 'Active', role: 'Field Officer - KONGOWE' },
    ],
    ...extra,
  };
}
const book = (picked, extra, opts) => { _clearWidgetCache(); return fakeDb(tables(picked, extra), opts); };

/** A database that counts every request and remembers what was asked of `settings`, so "no read was added" is a number and not a hope. */
function spyDb(db0) {
  const log = [];
  const wrap = (name, q, rec) => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { log.push(rec); return res(r); }, rej);
    const v = o[p];
    if (typeof v !== 'function') return v;
    return (...a) => {
      if (name === 'settings' && (p === 'eq' || p === 'in') && a[0] === 'key') rec.keys = rec.keys.concat(a[1]);
      if (p === 'upsert' || p === 'insert' || p === 'update' || p === 'delete') rec.write = true;
      const out = v.apply(o, a);
      return out === o ? wrap(name, o, rec) : out;
    };
  } });
  return {
    db: { from: n => wrap(n, db0.from(n), { table: n, keys: [], write: false }), rpc: (n, a) => wrap('rpc:' + n, db0.rpc(n, a), { table: 'rpc:' + n, keys: [], write: false }), _dump: n => db0._dump(n) },
    log,
    trips: () => log.length,
    linkReads: () => log.filter(r => r.table === 'settings' && r.keys.includes(G.LINK_KEY)).length,
    settingsReads: () => log.filter(r => r.table === 'settings' && !r.write).length,
  };
}

function fakeRes() {
  const res = { statusCode: 200, body: null, setHeader() {}, status(c) { res.statusCode = c; return res; }, json(o) { res.body = o; return res; }, end() { return res; } };
  return res;
}
/** Drive a REAL endpoint handler once against a fake database standing in for the module's own client (the harness of test/upload-speed.test.mjs),
    with the two half-minute memos that are kept against that client dropped first, so one test's book never answers for the next. */
async function run(handler, db, req) {
  const orig = { from: supabase.from, rpc: supabase.rpc };
  supabase.from = db.from; supabase.rpc = db.rpc;
  G.clearLinkRolesCache(supabase); clearSystemOpenCache(supabase);
  try { const res = fakeRes(); await handler({ method: 'GET', headers: {}, query: {}, ...req }, res); return res; }
  finally { supabase.from = orig.from; supabase.rpc = orig.rpc; G.clearLinkRolesCache(supabase); clearSystemOpenCache(supabase); }
}

/* ============================================================================================ the rule itself */

test('A ROLE IS COMPARED THE WAY auth.js FINDS A ROLE\'S ROW (trimmed, in capitals): the two can never disagree about which role a spelling is', () => {
  const spellings = ['FIELD OFFICER', 'Field Officer', ' field officer ', 'FIELD  OFFICER', 'FIELDOFFICER', 'PMO COLLECTION', 'Pmo Collection', 'GMO', 'gmo ', 'G.M.O', '', '  ', null, undefined, 0, 'ADMIN'];
  for (const a of spellings) for (const b of spellings) {
    const authSaysSame = pickRoleTabs([{ role: a, tabs: ['x'] }], b) !== null;
    const gateSaysSame = !!G.roleKey(a) && G.roleKey(a) === G.roleKey(b);
    assert.equal(gateSaysSame, authSaysSame, JSON.stringify([a, b]));
    assert.equal(G.rolePicked([a], b), authSaysSame, 'rolePicked ' + JSON.stringify([a, b]));
  }
  assert.equal(G.rolePicked([], 'GMO'), false); assert.equal(G.rolePicked(null, 'GMO'), false); assert.equal(G.rolePicked(['GMO'], ''), false);
});

test('THE PICKED ROLES ARE READ OFF THE SETTINGS ROW: a JSON list, or what a person typed by hand; a damaged row picks nobody; one name a role whatever its case', () => {
  assert.deepEqual(G.parseLinkRoles('["FIELD OFFICER","GMO"]'), ['FIELD OFFICER', 'GMO']);
  assert.deepEqual(G.parseLinkRoles(['FIELD OFFICER', 'GMO']), ['FIELD OFFICER', 'GMO']);
  assert.deepEqual(G.parseLinkRoles('FIELD OFFICER, GMO'), ['FIELD OFFICER', 'GMO'], 'typed by hand with commas');
  assert.deepEqual(G.parseLinkRoles('FIELD OFFICER\nGMO\n\n'), ['FIELD OFFICER', 'GMO'], 'or one a line');
  assert.deepEqual(G.parseLinkRoles('  Field Officer  '), ['Field Officer'], 'a single name, kept as spelt');
  assert.deepEqual(G.parseLinkRoles('["GMO","gmo"," Gmo "]'), ['GMO'], 'one role whatever its case');
  for (const nothing of [null, undefined, '', '   ', '[]', '[', '{"a":1}', '{', '[1,', 'null', true, false, 0]) {
    assert.deepEqual(G.parseLinkRoles(nothing === 'null' ? null : nothing), [], JSON.stringify(nothing) + ' picks nobody');
  }
  assert.deepEqual(G.parseLinkRoles('[{"role":"GMO"},["GMO"],null,true,"GMO",7]'), ['GMO', '7'], 'only text and numbers are names');
  assert.equal(G.parseLinkRoles(JSON.stringify(Array.from({ length: 500 }, (_, i) => 'R' + i))).length, G.LINK_MAX_ROLES, 'a huge row is cut');
  assert.equal(G.parseLinkRoles('["' + 'X'.repeat(500) + '"]')[0].length, G.LINK_MAX_NAME, 'and so is a huge name');
});

test('WHERE A REQUEST COMES FROM: the page\'s own word decides; a page that says nothing is known by the app\'s header, the web view\'s mark or the bridge\'s handset id; only a request that shows none of them is the web', () => {
  // the page's word, both ways, whatever else the request shows
  assert.equal(G.clientOf({ via: 'app' }), 'app');
  assert.equal(G.clientOf({ via: 'app', ua: UA_DESKTOP }), 'app', 'the installed app is never doubted for its browser name: no installed app may ever be turned away');
  assert.equal(G.clientOf({ via: ' APP ' }), 'app');
  assert.equal(G.clientOf({ via: 'web', ua: UA_WEBVIEW, xrw: G.APP_PACKAGE, device: APP_ID }), 'web', 'a page that knows it has no bridge says so, even inside another app\'s web view');
  // a page from before the rule
  assert.equal(G.clientOf({ ua: UA_WEBVIEW }), 'app', 'the web view\'s mark');
  assert.equal(G.clientOf({ xrw: G.APP_PACKAGE, ua: UA_CHROME }), 'app', 'Android\'s own header, when it is ours');
  assert.equal(G.clientOf({ xrw: 'com.SamaritanTechs.HopeCalls' }), 'app');
  assert.equal(G.clientOf({ xrw: 'com.facebook.katana', ua: UA_CHROME }), 'web', 'another app\'s header is not ours');
  assert.equal(G.clientOf({ device: APP_ID, ua: UA_CHROME }), 'app', 'the handset id only the bridge makes');
  assert.equal(G.clientOf({ device: WEB_ID, ua: UA_CHROME }), 'web', 'the id a browser\'s page makes');
  for (const notBridge of ['a0123456789abcde', 'a0123456789abcdef0', 'A0123456789ABCDEF', 'b0123456789abcdef', 'a0123456789abcdeg', 'd1', '', null]) {
    assert.equal(G.clientOf({ device: notBridge, ua: UA_CHROME }), 'web', JSON.stringify(notBridge) + ' is not the bridge\'s shape');
  }
  assert.equal(G.clientOf({ ua: UA_CHROME }), 'web');
  assert.equal(G.clientOf({ ua: UA_DESKTOP }), 'web');
  assert.equal(G.clientOf({}), 'web', 'a request that shows nothing (a hand-made one) is the web');
  assert.equal(G.clientOf({ via: 'application' }), 'web', 'an unknown word is no word');
  // never throws, whatever it is handed
  const hostile = { toString() { throw new Error('no'); } };
  const odd = [null, undefined, 0, 'app', [], { via: hostile }, { ua: hostile, xrw: hostile, device: hostile }, { via: ['app'] }, { via: { a: 1 } }, { ua: ['x; wv)'] }, Object.create(null)];
  odd.forEach((ev, i) => assert.doesNotThrow(() => G.clientOf(ev), 'odd evidence number ' + i));
  assert.equal(G.clientOf({ via: ['app'] }), 'app', 'a repeated query value is read as its first');
  assert.equal(G.clientOf({ via: hostile }), 'web');
});

test('WHAT A REQUEST SHOWS: the page\'s word from the body or the query, and the two headers; never a throw on a request with no body, query or headers', () => {
  assert.deepEqual(G.evidenceOf({ headers: { 'user-agent': UA_CHROME, 'x-requested-with': 'x.y' }, body: { via: 'app' }, query: { via: 'web' } }), { via: 'app', ua: UA_CHROME, xrw: 'x.y' }, 'the body\'s word first');
  assert.deepEqual(G.evidenceOf({ headers: {}, query: { via: 'web' } }), { via: 'web', ua: undefined, xrw: undefined });
  for (const req of [null, undefined, {}, { body: 'a string body' }, { headers: null, body: null, query: null }]) assert.doesNotThrow(() => G.evidenceOf(req));
  assert.equal(G.clientOf(G.evidenceOf({})), 'web');
});

test('NOTHING PICKED (THE DEFAULT) TURNS NOBODY AWAY, from anywhere; and a book that has never heard of the rule is the same', async () => {
  for (const picked of [undefined, [], '', '[]']) {
    const db = book(picked);
    for (const u of [OFFICER, GMO, ADMIN, AUDITOR]) for (const ev of [WEB, APP, OLD_WEB_PAGE, OLD_APP_PAGE, {}]) {
      assert.equal(await G.requireLinkAllowed(db, u, ev, NOW), true, u.role + ' ' + JSON.stringify(picked));
    }
  }
});

test('A PICKED ROLE IS TURNED AWAY IN A BROWSER AND LET IN FROM THE INSTALLED APP; a role that is not picked comes in from anywhere', async () => {
  const db = book(['FIELD OFFICER']);
  for (const ev of [WEB, OLD_WEB_PAGE, {}, { via: 'web', ua: UA_WEBVIEW }]) {
    await assert.rejects(() => G.requireLinkAllowed(db, OFFICER, ev, NOW), e => e instanceof G.AppOnlyError && e.status === 403 && e.appOnly === true && e.message === G.APP_ONLY_WORDS, JSON.stringify(ev));
  }
  for (const ev of [APP, OLD_APP_PAGE, { via: 'app' }, { xrw: G.APP_PACKAGE }]) assert.equal(await G.requireLinkAllowed(db, OFFICER, ev, NOW), true, 'the installed app: ' + JSON.stringify(ev));
  for (const ev of [WEB, APP, {}]) assert.equal(await G.requireLinkAllowed(db, GMO, ev, NOW), true, 'a GMO is not picked');
  // whatever case the role was typed in, on the code or on the row
  const db2 = book(['field officer']);
  await assert.rejects(() => G.requireLinkAllowed(db2, { ...OFFICER, role: ' Field Officer ' }, WEB, NOW), e => e.appOnly === true);
  assert.equal(G.linkRefused(['GMO'], 'gmo', WEB), true); assert.equal(G.linkRefused(['GMO'], 'gmo', APP), false); assert.equal(G.linkRefused(['GMO'], 'OPM', WEB), false); assert.equal(G.linkRefused([], 'GMO', WEB), false);
});

test('WHOEVER CAN OPEN SETTINGS IS NEVER TURNED AWAY, and the setting is not even read for them; the installed app reads nothing either', async () => {
  /* COUNTED, not only thrown: the rule answers "nothing picked" for a table that will not answer, so a throw here would be swallowed and prove nothing
     (the first form of this test was exactly that, and a break that read the setting for the installed app passed it). */
  let asked = 0;
  const dead = { from() { asked++; throw new Error('the settings table must not be asked'); } };
  // an admin and a view-only code hold Settings (system-gate.js isAdminUser): never stopped, even by a row edited by hand to name them
  assert.equal(await G.requireLinkAllowed(dead, ADMIN, WEB, NOW), true);
  assert.equal(await G.requireLinkAllowed(dead, AUDITOR, WEB, NOW), true);
  assert.equal(await G.requireLinkAllowed(dead, { ...GMO, tabs: ['settings'] }, WEB, NOW), true, 'a Settings tick on a person\'s own code');
  assert.equal(asked, 0, 'whoever can open Settings: the setting was not asked');
  assert.equal(await G.requireLinkAllowed(book(['ADMIN', 'AUDITOR']), ADMIN, WEB, NOW), true);
  // the installed app: nothing is read
  assert.equal(await G.requireLinkAllowed(dead, OFFICER, APP, NOW), true);
  assert.equal(await G.requireLinkAllowed(dead, OFFICER, OLD_APP_PAGE, NOW), true);
  assert.equal(await G.requireLinkAllowed(dead, GMO, { xrw: G.APP_PACKAGE }, NOW), true);
  assert.equal(asked, 0, 'the installed app: the setting was not asked');
  // and through the real doors: a ticked role's request from the app never reads the rule's row; the same request from a browser does, once
  const s = spyDb(book(['FIELD OFFICER']));
  let r = await run(meHandler, s.db, { query: { code: 'KON123', via: 'app' }, headers: { 'user-agent': UA_WEBVIEW } });
  assert.equal(r.statusCode, 200); assert.equal(s.linkReads(), 0, 'the portal\'s sign-in, from the app');
  r = await run(portalHandler, s.db, { method: 'POST', body: { code: 'KON123', fn: 'noSuchFunction', args: {}, via: 'app' }, headers: { 'user-agent': UA_WEBVIEW } });
  assert.ok(!r.body.appOnly); assert.equal(s.linkReads(), 0, 'the portal\'s door, from the app');
  r = await run(meHandler, s.db, { query: { code: 'KON123' }, headers: { 'user-agent': UA_WEBVIEW } });
  assert.equal(r.statusCode, 200); assert.equal(s.linkReads(), 0, 'a page from before the rule inside the app (the web view\'s mark)');
  r = await run(meHandler, s.db, { query: { code: 'KON123', via: 'web' }, headers: { 'user-agent': UA_CHROME } });
  assert.equal(r.statusCode, 403); assert.equal(s.linkReads(), 1, 'a browser: the one small read');
});

test('A SETTINGS TABLE THAT WILL NOT ANSWER IS "NOTHING PICKED": this rule is never the reason somebody cannot work', async () => {
  const throws = { from() { throw new Error('database is having a moment'); } };
  assert.deepEqual(await G.linkRoles(throws, NOW), []);
  assert.equal(await G.requireLinkAllowed(throws, OFFICER, WEB, NOW), true);
  const errors = { from() { return { select() { return this; }, eq() { return this; }, maybeSingle() { return Promise.resolve({ data: null, error: { message: 'timeout' } }); } }; } };
  assert.deepEqual(await G.linkRoles(errors, NOW), []);
  assert.equal(await G.requireLinkAllowed(errors, OFFICER, WEB, NOW), true);
});

test('THE PICKED ROLES ARE READ ONCE AND TRUSTED FOR HALF A MINUTE, per database; the setter\'s drop is at once; a clock that went back is not trusted', async () => {
  const s = spyDb(book(['GMO']));
  assert.deepEqual(await G.linkRoles(s.db, NOW), ['GMO']);
  for (let i = 1; i <= 20; i++) await G.linkRoles(s.db, NOW + i * 1000);
  assert.equal(s.linkReads(), 1, 'twenty more asks inside the half minute: one read');
  await G.linkRoles(s.db, NOW + 29999); assert.equal(s.linkReads(), 1);
  await G.linkRoles(s.db, NOW + 30000); assert.equal(s.linkReads(), 2, 'at thirty seconds it is read again');
  await G.linkRoles(s.db, NOW + 20000); assert.equal(s.linkReads(), 3, 'a clock that went back is not served an answer from its future');
  G.clearLinkRolesCache(s.db);
  await G.linkRoles(s.db, NOW + 20001); assert.equal(s.linkReads(), 4, 'dropped: read again at once');
  // two databases never answer for each other
  const a = book(['GMO']), b = book([]);
  assert.deepEqual(await G.linkRoles(a, NOW), ['GMO']); assert.deepEqual(await G.linkRoles(b, NOW), []);
});

test('THE WORDS: both languages, they name HOPE Calls (a portal page from before the rule draws "use HOPE Calls" for a 403 that does) and carry the phrase the call page looks for', async () => {
  assert.match(G.APP_ONLY_WORDS, /app ya HOPE Calls tu/); assert.match(G.APP_ONLY_WORDS, / \/ Your role signs in through the installed HOPE Calls app only/);
  const call = await readFile(new URL('../public/call.html', import.meta.url), 'utf8');
  const m = call.match(/var APP_ONLY_RE_ = \/([^/]+)\/;/);
  assert.ok(m, 'the call page tells this refusal by a phrase');
  assert.ok(new RegExp(m[1]).test(G.APP_ONLY_WORDS), 'and the server\'s words carry it');
  assert.ok(/HOPE Calls/.test(G.APP_ONLY_WORDS));
  assert.ok(!new RegExp(m[1]).test(new SystemClosedError().message), 'the closed-system words do not: the two are never taken for each other');
});

/* ============================================================================================ the portal's doors */

test('THE PORTAL\'S SIGN-IN (/api/me) TURNS A PICKED ROLE\'S BROWSER AWAY WITH 403 AND appOnly, and lets the same code in from the app; an admin and an unpicked role come in from anywhere', async () => {
  const db = book(['FIELD OFFICER', 'GMO']);
  const me = (code, via, ua) => run(meHandler, db, { query: { code, ...(via ? { via } : {}) }, headers: { 'user-agent': ua || UA_CHROME } });
  let r = await me('KON123', 'web');
  assert.equal(r.statusCode, 403); assert.deepEqual(r.body, { ok: false, error: G.APP_ONLY_WORDS, appOnly: true });
  r = await me('KON123');                                     // a page from before the rule, in a browser
  assert.equal(r.statusCode, 403); assert.equal(r.body.appOnly, true);
  r = await me('GMO1', 'web'); assert.equal(r.statusCode, 403, 'a picked leader role too');
  r = await me('KON123', 'web', UA_WEBVIEW); assert.equal(r.statusCode, 403, 'another app\'s web view, on a page that says it has no bridge');
  r = await me('KON123', 'app', UA_WEBVIEW);
  assert.equal(r.statusCode, 200); assert.equal(r.body.role, FIELD_OFFICER_ROLE); assert.ok(!('appOnly' in r.body));
  r = await me('KON123', undefined, UA_WEBVIEW); assert.equal(r.statusCode, 200, 'a page from before the rule, inside the installed app');
  r = await me('GMO1', 'app'); assert.equal(r.statusCode, 200);
  r = await me('ADM1', 'web'); assert.equal(r.statusCode, 200, 'the admin, from a browser'); assert.equal(r.body.role, 'ADMIN');
  r = await me('COL1', 'web'); assert.equal(r.statusCode, 200, 'an office role that is not picked, from a browser');
  r = await me('BOSS1', 'web'); assert.equal(r.statusCode, 200);
  r = await me('NOPE', 'web'); assert.equal(r.statusCode, 401, 'a wrong code is still a wrong code'); assert.ok(!('appOnly' in r.body));
  // nothing picked: exactly as before, for everybody
  const open = book([]);
  for (const c of ['KON123', 'GMO1', 'ADM1', 'COL1']) { const x = await run(meHandler, open, { query: { code: c }, headers: { 'user-agent': UA_CHROME } }); assert.equal(x.statusCode, 200, c); }
});

test('EVERY PORTAL DOOR ASKS IT: /api/portal and /api/dashboard refuse a picked role\'s browser before anything runs, and run for the app; asked BEFORE the open/closed switch', async () => {
  const db = book(['FIELD OFFICER']);
  const portal = (code, via, ua) => run(portalHandler, db, { method: 'POST', body: { code, fn: 'noSuchFunction', args: {}, ...(via ? { via } : {}) }, headers: { 'user-agent': ua || UA_CHROME } });
  let r = await portal('KON123', 'web');
  assert.equal(r.statusCode, 403); assert.deepEqual(r.body, { ok: false, error: G.APP_ONLY_WORDS, appOnly: true });
  r = await portal('KON123');
  assert.equal(r.statusCode, 403); assert.equal(r.body.appOnly, true, 'a hand-made request that says nothing is the web');
  r = await portal('KON123', 'app', UA_WEBVIEW);
  assert.notEqual(r.statusCode, 403, 'from the app the gate is passed (the function name is then refused for its own reason)'); assert.ok(!r.body.appOnly);
  r = await portal('GMO1', 'web'); assert.notEqual(r.statusCode, 403, 'an unpicked role in a browser');
  r = await portal('ADM1', 'web'); assert.notEqual(r.statusCode, 403, 'the admin in a browser');
  r = await run(dashboardHandler, db, { query: { code: 'KON123', via: 'web' }, headers: { 'user-agent': UA_CHROME } });
  assert.equal(r.statusCode, 403); assert.equal(r.body.appOnly, true, 'the old dashboard page\'s route');
  // CLOSED and picked and in a browser: told about its own door (the app), not about the switch; closed and in the app: told the system is closed
  const closedDb = fakeDb(tables(['FIELD OFFICER'], { settings: [{ key: 'SYSTEM_OPEN', value: 'NO' }, { key: G.LINK_KEY, value: '["FIELD OFFICER"]' }] }));
  r = await run(portalHandler, closedDb, { method: 'POST', body: { code: 'KON123', fn: 'x', via: 'web' }, headers: { 'user-agent': UA_CHROME } });
  assert.equal(r.statusCode, 403); assert.equal(r.body.appOnly, true);
  r = await run(portalHandler, closedDb, { method: 'POST', body: { code: 'KON123', fn: 'x', via: 'app' }, headers: { 'user-agent': UA_WEBVIEW } });
  assert.equal(r.statusCode, 403); assert.ok(!r.body.appOnly, 'the closed-system refusal carries no appOnly'); assert.match(r.body.error, /Mfumo umefungwa/);
});

test('/api/upload IS NOT ASKED THIS AT ALL: a picked role that holds the upload tab uploads from a browser as before, and the request makes the same trips with a role picked as with none', async () => {
  // FIELD OFFICER is ticked for `upload` in this book (never in real life): the point is that the upload's own door is untouched.
  const body = { code: 'KON123', type: 'no-such-type', rows: [] };
  const tripsOf = async picked => {
    const s = spyDb(book(picked));
    const r = await run(uploadHandler, s.db, { method: 'POST', body, headers: { 'user-agent': UA_CHROME } });
    return { status: r.statusCode, err: String(r.body && r.body.error), trips: s.trips(), linkReads: s.linkReads() };
  };
  const none = await tripsOf([]), pickedRun = await tripsOf(['FIELD OFFICER']);
  assert.ok(!/HOPE Calls app only/.test(pickedRun.err), 'the upload is not turned away by the link rule: ' + pickedRun.err);
  assert.equal(pickedRun.status, 400); assert.match(pickedRun.err, /No data rows found/, 'it got PAST the sign-in to the upload\'s own check of the file (a wrong code is a 401)');
  assert.equal(pickedRun.status, none.status); assert.equal(pickedRun.err, none.err, 'the same answer either way');
  const wrong = await run(uploadHandler, book(['FIELD OFFICER']), { method: 'POST', body: { ...body, code: 'NOPE' }, headers: { 'user-agent': UA_CHROME } });
  assert.equal(wrong.statusCode, 401, 'and the sign-in is still there');
  assert.equal(pickedRun.trips, none.trips, 'and the same number of trips');
  assert.equal(pickedRun.linkReads, 0, 'the link rule\'s row is never read by an upload'); assert.equal(none.linkReads, 0);
  const src = await readFile(new URL('../api/upload.js', import.meta.url), 'utf8');
  assert.match(src, /import \{ gatedUser, can, withApi \} from '\.\/_lib\/auth\.js';/); assert.match(src, /const user = await gatedUser\(code\);/);
  assert.ok(!/link-gate|gatedUserVia|evidenceOf|hopeVia/.test(src), 'api/upload.js knows nothing of the rule');
  const auth = await readFile(new URL('../api/_lib/auth.js', import.meta.url), 'utf8');
  const plain = auth.match(/export async function gatedUser\(code, opts\) \{[\s\S]*?\n\}/)[0];
  assert.ok(!/requireLinkAllowed/.test(plain), 'and the gate it calls does not ask it');
});

test('EVERY OTHER DOOR THAT TAKES A CODE ASKS IT, WITH THE REQUEST\'S OWN EVIDENCE: no route but the upload still calls the gate that does not', async () => {
  for (const f of ['portal.js', 'dashboard.js', 'defaulters.js', 'expected.js', 'comments.js', 'followup.js', 'claudian.js']) {
    let src = (await readFile(new URL('../api/' + f, import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/[^\n]*/g, '$1');
    if (f === 'portal.js') {
      // the portal's door asks everything EXCEPT the three requests the installed app's own background code makes (the test below reads the Android sources)
      // (a lost phone's code passes this door by either road, `lostOk`, to report where it is: lost-phone.js; the wall stands behind it, in portalApi)
      const one = 'const user = isAppBackgroundFn(fn) ? await gatedUser(code, { lostOk: true }) : await gatedUserVia(code, evidenceOf(req), { lostOk: true });';
      assert.equal(src.split(one).length, 2, 'portal.js: the one line that decides, once');
      src = src.replace('isAppBackgroundFn(fn) ? await gatedUser(code, { lostOk: true }) : ', '');
    }
    assert.ok(!/\bgatedUser\(/.test(src), f + ' does not call the gate that does not ask');
    const n = (src.match(/gatedUserVia\(/g) || []).length;
    assert.ok(n >= 1, f + ' asks');
    assert.equal((src.match(/gatedUserVia\(\s*[^,;()]+(?:\.[^,;()]+)*,\s*evidenceOf\(req\)\s*[,)]/g) || []).length, n, f + ': every ask carries the request\'s evidence, as its second argument');
    // and only the portal's door lets a lost phone's code through to report its position
    assert.equal(/lostOk/.test(src), f === 'portal.js', f + (f === 'portal.js' ? ' passes lostOk' : ' does not pass lostOk'));
  }
  const me = await readFile(new URL('../api/me.js', import.meta.url), 'utf8');
  const meCode = me.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/[^\n]*/g, '$1');
  // (since handbook Part 335 two lines stand between: whether the week's question came with the request, and its answer to every code that is not a lost phone's, which reads nothing)
  assert.match(meCode, /const user = await authCodeResolvedPortal\(req\.query\.code\);\s*const weekQ = weekAsked\(req\.query\[WEEK_ASK\]\);\s*if \(user\.lost\) \{[\s\S]{0,700}?\n  \}\s*if \(weekQ\) return \{ ok: false, week: weekWord\(false\) \};\s*await requireLinkAllowed\(supabase, user, evidenceOf\(req\)\);\s*const admin = isAdminUser\(user\);/,
    'the sign-in asks right after it knows who it is, before anything else is read; only a lost phone\'s code is answered before it (it is never asked this), and a device whose week has turned is told to sign out before it');
});

test('THE INSTALLED APP\'S OWN BACKGROUND CODE IS NEVER TURNED AWAY: its alert poller and its location service (its position, and the month\'s strip for its bar) post to the portal\'s door with no word of a page, and are answered as before with their role ticked', async () => {
  /* The requests exactly as AlertPoller.java and OfficerLocationService.java build them: a JSON body of code, fn and args, a Content-Type, and the
     user agent Android's own HTTP stack sends. No `via`, no web view mark, no "requested with" header. */
  const DALVIK = 'Dalvik/2.1.0 (Linux; U; Android 13; SM-A135F Build/TP1A.220624.014)';
  const native = (db, code, fn, args) => run(portalHandler, db, { method: 'POST', body: { code, fn, args }, headers: { 'content-type': 'application/json', 'user-agent': DALVIK } });
  const mk = picked => book(picked, { roles: [{ role: 'GMO', tabs: ['dashboard', 'followup', 'impreq'] }, { role: 'FIELD OFFICER', tabs: ['followup', 'impreq'] }] });
  assert.equal(G.clientOf({ ua: DALVIK }), 'web', 'by what it shows of itself such a request reads as the web: that is why the three are named');
  for (const picked of [[], ['GMO', 'FIELD OFFICER']]) {
    const db = mk(picked), what = JSON.stringify(picked);
    for (const code of ['GMO1', 'KON123']) {
      let r = await native(db, code, 'pushPending', { device: 'a0123456789abcdef', since: 0 });
      assert.equal(r.statusCode, 200, code + ' pushPending, ticked ' + what + ': ' + JSON.stringify(r.body));
      assert.equal(r.body.ok, true); assert.ok(Array.isArray(r.body.items), 'the poller\'s own answer: the queued alerts and how often to ask');
      r = await native(db, code, 'officerBeat', { lat: -6.7924, lng: 39.2083, locAcc: 12, locAt: NOW });
      assert.equal(r.statusCode, 200, code + ' officerBeat, ticked ' + what + ': ' + JSON.stringify(r.body));
      /* The month's strip for the bar (handbook Part 190): never refused by THIS rule. A GMO holds the Dashboard, so it is answered (figures, or "not yet"
         on a book whose month is still filling); the team's code does not, so its own gate refuses it, in the gate's words and never in this rule's. */
      r = await native(db, code, 'monthStrip', {});
      assert.ok(!r.body.appOnly, code + ' monthStrip, ticked ' + what + ': never this rule\'s refusal: ' + JSON.stringify(r.body));
      if (code === 'GMO1') { assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.ok, true); assert.ok('title' in r.body && 'again' in r.body, 'the strip\'s own answer'); }
      else { assert.equal(r.statusCode, 403); assert.match(r.body.error, /not open to your role/, 'the Dashboard\'s gate, not the link rule'); }
    }
  }
  // the same hand-made request for ANY OTHER function is the web, and a ticked role's is refused: the three names open nothing else
  const db = mk(['GMO', 'FIELD OFFICER']);
  for (const fn of ['dashboard', 'dashboardFull', 'orodhaJudge', 'followupList', 'pushKey', 'pushSubscribe', 'officerLocationsList', 'PUSHPENDING', 'pushPending ', 'MONTHSTRIP', 'monthStrip ', 'monthstrip', 'constructor', '']) {
    const r = await native(db, 'GMO1', fn, {});
    assert.equal(r.statusCode, 403, JSON.stringify(fn)); assert.equal(r.body.appOnly, true, JSON.stringify(fn));
  }
  for (const fn of [['pushPending'], { toString: () => 'pushPending' }, null, 7]) {
    const r = await native(db, 'GMO1', fn, {});
    assert.equal(r.body.appOnly, true, 'a name that is not the text itself is not one of the three: ' + JSON.stringify(fn));
  }
  // they still pass the code and the open/closed switch, exactly as before the rule
  let r = await native(db, 'NOPE', 'pushPending', {});
  assert.equal(r.statusCode, 401, 'a wrong code is still a wrong code');
  const closed = fakeDb(tables(['GMO'], { settings: [{ key: 'SYSTEM_OPEN', value: 'NO' }, { key: G.LINK_KEY, value: '["GMO"]' }] }));
  r = await native(closed, 'GMO1', 'pushPending', {});
  assert.equal(r.statusCode, 403); assert.ok(!r.body.appOnly); assert.match(r.body.error, /Mfumo umefungwa/, 'a closed system is still closed to them');
  // and they cost what they cost before the rule: the rule's row is never read for them
  for (const fn of ['pushPending', 'officerBeat', 'monthStrip']) {
    const cost = async picked => { const s = spyDb(mk(picked)); await native(s.db, 'GMO1', fn, { since: 0, lat: -6.8, lng: 39.2 }); return { trips: s.trips(), link: s.linkReads() }; };
    const none = await cost([]), some = await cost(['GMO', 'FIELD OFFICER']);
    assert.equal(some.link, 0, fn + ': the rule\'s row is not read'); assert.equal(none.link, 0);
    assert.equal(some.trips, none.trips, fn + ': the same trips with its role ticked as with nothing ticked');
  }
});

test('THE ANDROID APP\'S OWN CODE CALLS NOTHING THE RULE WOULD REFUSE: every function it posts to a door that asks is one of the named three, and each named one is really called', async () => {
  const { readdir } = await import('node:fs/promises');
  const dir = new URL('../android/app/src/main/java/com/samaritantechs/hopecalls/', import.meta.url);
  const files = (await readdir(dir)).filter(f => f.endsWith('.java'));
  assert.ok(files.length >= 6, 'the app\'s sources are where this test looks: ' + files.length + ' files');
  const routes = new Set(), fns = new Set(), setsAgent = [];
  for (const f of files) {
    const src = (await readFile(new URL(f, dir), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'])\/\/[^\n]*/g, '$1');     // code only: a comment may name anything
    for (const m of src.matchAll(/"(\/api\/[a-z-]+)"/g)) routes.add(m[1]);
    for (const m of src.matchAll(/\.put\(\s*"fn"\s*,\s*"([^"]+)"\s*\)/g)) fns.add(m[1]);
    if (/openConnection\(\)/.test(src) && /setRequestProperty\(\s*"User-Agent"/.test(src)) setsAgent.push(f);
  }
  assert.deepEqual([...routes].sort(), ['/api/app-version', '/api/portal'], 'the doors the app\'s own code posts to: the portal\'s (which asks) and the version (public)');
  assert.deepEqual([...fns].sort(), [...G.APP_BACKGROUND_FNS].sort(), 'the portal functions the app\'s own code calls ARE the list the door never asks');
  for (const fn of G.APP_BACKGROUND_FNS) assert.equal(G.isAppBackgroundFn(fn), true);
  assert.deepEqual(setsAgent, [], 'no background request sets a user agent of its own (if one ever does, it must be one clientOf knows)');
  // and no PAGE calls either of the two, so not asking them hands a browser no screen
  const { readdir: rd } = await import('node:fs/promises');
  const pub = new URL('../public/', import.meta.url);
  const pages = (await rd(pub)).filter(f => /\.(html|js)$/.test(f)).map(f => new URL(f, pub)).concat((await rd(new URL('mod/', pub))).filter(f => f.endsWith('.js')).map(f => new URL('mod/' + f, pub)));
  for (const u of pages) {
    const src = (await readFile(u, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const fn of G.APP_BACKGROUND_FNS) assert.ok(!new RegExp("['\"]" + fn + "['\"]").test(src), u.pathname.split('/public/')[1] + ' does not call ' + fn);
  }
});

/* ============================================================================================ HOPE Calls: its sign-in and its boot (HOPE Live's door is gone) */

const STAFF_ID_BY_PHONE = { '0712999999': 'ST001/2026', '0712000001': 'ST002/2026', '0712000002': 'ST003/2026' };
const reg = (db, dev, ctx, over = {}) => {
  const phone = over.phone || '0712999999';
  const args = [dev, over.name === undefined ? 'JUMA ISSA' : over.name, '', over.code || '', phone, over.code ? '' : (over.pass || 'KON123')];
  if (!over.code) args.push(STAFF_ID_BY_PHONE[phone] || '');       // the team-code (officer) path alone needs it; a leader's own access code never does
  return callApi(db, 'api_callRegister', args, NOW, ctx);
};
const boot = (db, dev, ctx) => callApi(db, 'api_callBoot', [dev], NOW, ctx);

test('HOPE CALLS\' SIGN-IN: a picked role does not register a handset through the web link (nothing is written); the installed app registers as before, new page or old', async () => {
  const db = book(['FIELD OFFICER', 'PMO COLLECTION']);
  for (const [dev, ctx] of [[WEB_ID, WEB], [WEB_ID, OLD_WEB_PAGE], [WEB_ID, {}], ['d1', { ua: UA_DESKTOP }], [APP_ID, { via: 'web', ua: UA_CHROME }]]) {
    await assert.rejects(() => reg(db, dev, ctx), e => e instanceof G.AppOnlyError && e.status === 403 && e.appOnly === true, JSON.stringify([dev, ctx]));
  }
  await assert.rejects(() => reg(db, WEB_ID, WEB, { code: 'COL1', phone: '0788111288' }), e => e.appOnly === true, 'a picked leader role, by its access code');
  assert.equal(db._dump('call_users').length, 0, 'nobody was registered');
  // the installed app: the page's word; and a page from before the rule, by the bridge's id or the web view's mark
  assert.equal((await reg(db, APP_ID, APP)).ok, true);
  assert.equal((await reg(db, 'a1111111111111111', { ua: UA_CHROME }, { phone: '0712000001', name: 'ASHA JUMA' })).ok, true, 'an old page in the app: the bridge\'s id alone');
  assert.equal((await reg(db, 'd-odd-id', OLD_APP_PAGE, { phone: '0712000002', name: 'OMARI R' })).ok, true, 'an old page in the app: the web view\'s mark alone');
  assert.equal((await reg(db, 'a2222222222222222', APP, { code: 'COL1', phone: '0788111288' })).ok, true, 'a picked leader role, from the app');
  assert.equal(db._dump('call_users').length, 4);
  // a wrong code is still told it is a wrong code, first
  await assert.rejects(() => reg(db, WEB_ID, WEB, { pass: 'WRONG' }), e => /team code is not correct/.test(e.message) && !e.appOnly);
  await assert.rejects(() => reg(db, WEB_ID, WEB, { code: 'NOPE' }), e => /Invalid access code/.test(e.message) && !e.appOnly);
});

test('HOPE CALLS\' SIGN-IN: an unpicked role registers in a browser as before; whoever can open Settings is never stopped; nothing picked changes nothing', async () => {
  const db = book(['FIELD OFFICER', 'OPERATIONS', 'ADMIN']);                 // OPERATIONS and ADMIN on the row by a hand edit: they hold Settings, so they are never stopped
  assert.equal((await reg(db, WEB_ID, WEB, { code: 'GMO1', phone: '0711000001' })).ok, true, 'a GMO is not picked: a browser registers');
  assert.equal((await reg(db, 'w2', WEB, { code: 'ADM1', phone: '0711000002' })).ok, true, 'the admin');
  assert.equal((await reg(db, 'w3', WEB, { code: 'BOSS1', phone: '0711000003' })).ok, true, 'a role ticked for Settings');
  await assert.rejects(() => reg(db, 'w4', WEB), e => e.appOnly === true, 'while the team code beside them is turned away');
  const open = book([]);
  assert.equal((await reg(open, WEB_ID, WEB)).ok, true, 'nothing picked: a team code registers in a browser, as before');
  assert.equal((await reg(book(undefined), WEB_ID, OLD_WEB_PAGE)).ok, true, 'a book with no such row at all');
});

test('HOPE CALLS\' SIGN-IN COSTS THE INSTALLED APP NOTHING: no read of the rule\'s row; only a request that does not look like the app reads it', async () => {
  const a = spyDb(book(['FIELD OFFICER']));
  await reg(a.db, APP_ID, APP);
  assert.equal(a.linkReads(), 0, 'the app\'s sign-in never reads the row');
  const b = spyDb(book([]));
  await reg(b.db, APP_ID, OLD_APP_PAGE);
  assert.equal(b.linkReads(), 0);
  // and it makes exactly the trips it made before the rule existed (the same request on a book with a role picked and with none)
  const t1 = spyDb(book(['FIELD OFFICER'])), t0 = spyDb(book([]));
  await reg(t1.db, APP_ID, APP); await reg(t0.db, APP_ID, APP);
  assert.equal(t1.trips(), t0.trips(), 'the same trips with a role picked as with none');
  const w = spyDb(book([]));
  await reg(w.db, WEB_ID, WEB);
  assert.equal(w.linkReads(), 1, 'a browser\'s sign-in reads it once');
  assert.equal(w.trips(), t0.trips() + 1, 'and that one read is all it adds');
});

test('HOPE CALLS\' BOOT (ITS LOGIN): a handset a picked role registered in a browser is turned away in words; the installed app never is; nothing picked changes nothing', async () => {
  const db = book([]);
  await reg(db, WEB_ID, WEB);                                                // a team-code officer who registered in a browser while nothing was picked
  await reg(db, APP_ID, APP, { phone: '0712000001', name: 'ASHA JUMA' });    // and one in the app
  await reg(db, 'wgmo', WEB, { code: 'GMO1', phone: '0711000001' });         // a GMO in a browser
  await reg(db, 'wadm', WEB, { code: 'ADM1', phone: '0711000002' });         // the admin in a browser
  for (const dev of [WEB_ID, APP_ID, 'wgmo', 'wadm']) assert.equal((await boot(db, dev, WEB)).ok, true, dev + ': nothing picked');
  // the admin picks FIELD OFFICER (every team code)
  await portalApi(db, ADMIN, 'linkRolesSet', { roles: ['FIELD OFFICER'] });
  let r = await boot(db, WEB_ID, WEB);
  assert.equal(r.ok, false); assert.equal(r.error, 'APP_ONLY'); assert.equal(r.message, G.APP_ONLY_WORDS);
  assert.deepEqual(Object.keys(r).sort(), ['brand', 'error', 'logo', 'message', 'motto', 'ok', 'systemOpen', 'teams'], 'the sign-in screen\'s own fields and nothing of the book');
  assert.deepEqual(r.teams, []);
  assert.equal((await boot(db, WEB_ID, OLD_WEB_PAGE)).error, 'APP_ONLY', 'a page from before the rule, in a browser: its own handset id says so');
  assert.equal((await boot(db, WEB_ID, {})).error, 'APP_ONLY', 'a request that shows nothing at all');
  for (const ctx of [APP, OLD_APP_PAGE, { ua: UA_CHROME }, {}]) assert.equal((await boot(db, APP_ID, ctx)).ok, true, 'the installed app, whatever else the request shows: ' + JSON.stringify(ctx));
  assert.equal((await boot(db, WEB_ID, { via: 'app' })).ok, true, 'the page\'s word decides');
  assert.equal((await boot(db, 'wgmo', WEB)).ok, true, 'a GMO is not picked');
  assert.equal((await boot(db, 'wadm', WEB)).ok, true, 'the admin');
  // a leader's role is the code's role NOW: the owner picks GMO and the GMO's browser is turned away at its next boot
  await portalApi(db, ADMIN, 'linkRolesSet', { roles: ['FIELD OFFICER', 'GMO'] });
  assert.equal((await boot(db, 'wgmo', WEB)).error, 'APP_ONLY');
  assert.equal((await boot(db, 'wadm', WEB)).ok, true);
  // and taking the ticks off lets everybody back in
  await portalApi(db, ADMIN, 'linkRolesSet', { roles: [] });
  for (const dev of [WEB_ID, 'wgmo']) assert.equal((await boot(db, dev, WEB)).ok, true, dev + ': unpicked again');
});

test('THE BOOT MAKES NO READ IT DID NOT MAKE BEFORE: the same trips with a role picked as with none, for the app and for a browser; the rule\'s row rides the ONE settings query', async () => {
  const mk = async picked => { const s = spyDb(book([])); await reg(s.db, APP_ID, APP); await reg(s.db, WEB_ID, WEB, { phone: '0712000001', name: 'ASHA JUMA' });
    if (picked) await portalApi(s.db, ADMIN, 'linkRolesSet', { roles: picked }); return s; };
  const none = await mk(null), some = await mk(['GMO']), mine = await mk(['FIELD OFFICER']);
  const tripsOf = async (s, dev, ctx) => { const before = s.trips(); const r = await boot(s.db, dev, ctx); return { n: s.trips() - before, r }; };
  const a0 = await tripsOf(none, APP_ID, APP), a1 = await tripsOf(some, APP_ID, APP), a2 = await tripsOf(mine, APP_ID, APP);
  assert.equal(a1.n, a0.n, 'the app, another role picked'); assert.equal(a2.n, a0.n, 'the app, its own role picked'); assert.equal(a2.r.ok, true);
  const w0 = await tripsOf(none, WEB_ID, WEB), w1 = await tripsOf(some, WEB_ID, WEB), w2 = await tripsOf(mine, WEB_ID, WEB);
  assert.equal(w1.n, w0.n, 'a browser, another role picked'); assert.equal(w2.r.error, 'APP_ONLY');
  assert.ok(w2.n <= w0.n, 'a browser that is turned away costs no more than one that is let in (' + w2.n + ' against ' + w0.n + ')');
  // a LEADER in a browser: the role is the code's role NOW, read off the codes and roles the boot already holds for a leader (a minute's memo): no trip more
  const mkL = async picked => { const s = spyDb(book([])); await reg(s.db, 'wgmo', WEB, { code: 'GMO1', phone: '0711000001' });
    if (picked) await portalApi(s.db, ADMIN, 'linkRolesSet', { roles: picked }); return s; };
  const l0 = await tripsOf(await mkL(null), 'wgmo', WEB), l1 = await tripsOf(await mkL(['PMO COLLECTION']), 'wgmo', WEB), l2 = await tripsOf(await mkL(['GMO']), 'wgmo', WEB);
  assert.equal(l0.r.ok, true); assert.equal(l1.r.ok, true); assert.equal(l2.r.error, 'APP_ONLY');
  assert.equal(l1.n, l0.n, 'a leader\'s browser, another role picked: ' + l1.n + ' against ' + l0.n);
  assert.ok(l2.n <= l0.n, 'a leader\'s browser that is turned away: ' + l2.n + ' against ' + l0.n);
  // the row is read by the boot's one settings query and by no other request of the boot
  const s = await mk(['FIELD OFFICER']); const start = s.log.length;
  await boot(s.db, APP_ID, APP);
  const asked = s.log.slice(start).filter(q => q.table === 'settings' && q.keys.includes(G.LINK_KEY));
  assert.equal(asked.length, 1); assert.ok(asked[0].keys.includes('CALL_BRAND') && asked[0].keys.includes('DATA_VERSION'), 'it is the boot\'s own query of several keys');
});

test('A BROWSER THAT WAS ALREADY IN IS PUT OUT AT ITS NEXT LIST OR ITS NEXT PING; the installed app never is, and an unpicked role and the admin work on', async () => {
  const db = book([]);
  await reg(db, WEB_ID, WEB);                                                // a team-code officer, in a browser, while nothing was picked
  await reg(db, APP_ID, APP, { phone: '0712000001', name: 'ASHA JUMA' });    // the same team, in the app
  await reg(db, 'wgmo', WEB, { code: 'GMO1', phone: '0711000001' });         // a GMO in a browser
  await reg(db, 'wcol', WEB, { code: 'COL1', phone: '0711000002' });         // a collection officer in a browser
  await reg(db, 'wadm', WEB, { code: 'ADM1', phone: '0711000003' });         // the admin in a browser
  const call = (fn, dev, ctx, ...rest) => callApi(db, fn, [dev, ...rest], NOW, ctx);
  const works = async (dev, ctx, what) => {
    assert.equal((await call('api_callList', dev, ctx, 'today')).ok, true, what + ': the list');
    assert.equal((await call('api_callList', dev, ctx, 'defaulters')).ok, true, what + ': the Def list');
    assert.equal((await call('api_callSync', dev, ctx, [])).ok, true, what + ': the ping');
  };
  const putOut = async (dev, ctx, what) => {
    for (const [fn, rest] of [['api_callList', ['today']], ['api_callList', ['defaulters']], ['api_callList', ['expdf']], ['api_callSync', [[]]]]) {
      await assert.rejects(() => call(fn, dev, ctx, ...rest), e => e instanceof G.AppOnlyError && e.status === 403 && e.appOnly === true && e.message === G.APP_ONLY_WORDS, what + ': ' + fn + ' ' + JSON.stringify(rest));
    }
  };
  for (const dev of [WEB_ID, 'wgmo', 'wcol', 'wadm']) await works(dev, WEB, dev + ', nothing picked');
  await portalApi(db, ADMIN, 'linkRolesSet', { roles: ['FIELD OFFICER', 'GMO'] });      // the admin ticks two roles while those tabs are open
  await putOut(WEB_ID, WEB, 'the officer\'s open browser');
  await putOut(WEB_ID, OLD_WEB_PAGE, 'the officer\'s open browser, a page from before the rule');
  await putOut(WEB_ID, {}, 'a request that shows nothing');
  await putOut('wgmo', WEB, 'the GMO\'s open browser');
  await works(APP_ID, APP, 'the same team in the installed app');
  await works(APP_ID, OLD_APP_PAGE, 'the installed app, a page from before the rule');
  await works(APP_ID, { ua: UA_CHROME }, 'the installed app by its handset id alone');
  await works('wcol', WEB, 'a role that is not picked, in a browser');
  await works('wadm', WEB, 'the admin, in a browser');
  await works(WEB_ID, null, 'a call with no request behind it (a test, an internal caller) is never asked');
  // the other requests an open tab can make are not asked: the list and the ping are the two it cannot avoid
  for (const [fn, rest] of [['api_callNotifications', []], ['api_callFind', ['amina']], ['api_callDailySummary', []]]) {
    let out; try { out = await call(fn, WEB_ID, WEB, ...rest); } catch (e) { out = { threw: e }; }
    assert.ok(!(out && out.threw && out.threw.appOnly), fn + ' is not asked');
  }
  await portalApi(db, ADMIN, 'linkRolesSet', { roles: [] });
  await works(WEB_ID, WEB, 'unpicked again: the browser works at once');
});

test('A LEADER\'S ROLE IS THE ROLE ITS ACCESS CODE CARRIES NOW, not the one the handset registered with; a name two codes carry falls back to the registered role', async () => {
  /* Each case is a FRESH book: the codes and roles the call door reads are a minute's memo kept against the database client and stamped with the wall clock
     (adminTabsSource_), so the code is edited BEFORE the first request that reads it. */
  const call = (db, fn, dev, ctx, ...rest) => callApi(db, fn, [dev, ...rest], NOW, ctx);
  const out = async (db, what) => {
    for (const [fn, rest] of [['api_callList', ['today']], ['api_callSync', [[]]]]) await assert.rejects(() => call(db, fn, 'wgmo', WEB, ...rest), e => e instanceof G.AppOnlyError && e.appOnly === true, what + ': ' + fn);
    assert.equal((await boot(db, 'wgmo', WEB)).error, 'APP_ONLY', what + ': the boot');
  };
  const inn = async (db, what) => {
    assert.equal((await call(db, 'api_callList', 'wgmo', WEB, 'today')).ok, true, what + ': the list');
    assert.equal((await call(db, 'api_callSync', 'wgmo', WEB, [])).ok, true, what + ': the ping');
    assert.equal((await boot(db, 'wgmo', WEB)).ok, true, what + ': the boot');
  };
  const mk = async (edit, picked) => {
    const db = book([]);
    await reg(db, 'wgmo', WEB, { code: 'GMO1', phone: '0711000001' });                     // registered as a GMO, in a browser, while nothing was picked
    assert.equal(db._dump('call_users').find(u => u.device_id === 'wgmo').role, 'GMO');
    edit(db._dump('access_codes'));
    await portalApi(db, ADMIN, 'linkRolesSet', { roles: picked });
    return db;
  };
  const toCollection = codes => { codes.find(c => c.code === 'GMO1').role = 'PMO COLLECTION'; };
  // the code was moved to a role that is not picked: the handset that registered as a GMO works on, though GMO is picked
  await inn(await mk(toCollection, ['GMO']), 'the code now carries a role that is not picked');
  // the code was moved to a role that IS picked: the handset is put out, though the role it registered with is not picked
  await out(await mk(toCollection, ['PMO COLLECTION']), 'the code now carries a picked role');
  // the code is as it was: the role it carries is the registered one
  await out(await mk(() => {}, ['GMO']), 'the code is unchanged');
  await inn(await mk(() => {}, ['PMO COLLECTION']), 'the code is unchanged and another role is picked');
  // two codes carry the name: neither can speak for the handset, so the role it registered with decides
  const twin = codes => { codes.push({ code: 'GMO2', name: 'a gmo ', role: 'PMO COLLECTION', teams: ['MBAGALA'], tabs: [] }); };
  await out(await mk(twin, ['GMO']), 'two codes of one name: the registered role, picked');
  await inn(await mk(twin, ['PMO COLLECTION']), 'two codes of one name: the registered role, not picked');
  // ... whichever of the two is read first. The door reads the codes in the order of the CODE itself (supabase.js PAGE_KEY), so the twin above, GMO2,
  // is read after the handset's own GMO1, and "the first one speaks" then says the same as "neither speaks": a break that let the first one speak
  // passed, twice (the second time with the twin merely put first in the table, which changes nothing). This twin's code sorts BEFORE GMO1.
  const twinFirst = codes => { codes.push({ code: 'AGMO2', name: 'a gmo ', role: 'PMO COLLECTION', teams: ['MBAGALA'], tabs: [] }); };
  await out(await mk(twinFirst, ['GMO']), 'two codes of one name, the other listed first: still the registered role, picked');
  await inn(await mk(twinFirst, ['PMO COLLECTION']), 'two codes of one name, the other listed first: still the registered role, not picked');
  // the code is gone: the registered role decides
  const gone = codes => { codes.splice(codes.findIndex(c => c.code === 'GMO1'), 1); };
  await out(await mk(gone, ['GMO']), 'the code was deleted: the registered role, picked');
  // a code whose holder can open Settings is never put out, whatever is picked (the portal's own reading of an admin)
  const boss = async picked => { const db = book([]); await reg(db, 'wgmo', WEB, { code: 'BOSS1', phone: '0711000009' }); db._dump('settings').push({ key: G.LINK_KEY, value: JSON.stringify(picked) }); return db; };
  await inn(await boss(['OPERATIONS', 'GMO']), 'a role ticked for Settings, even if a hand-edited row names it');
});

test('WHAT THAT COSTS: THE INSTALLED APP NOTHING (the same trips, the rule\'s row never read, with a role picked or none); A BROWSER one small read of one row, shared for half a minute', async () => {
  const mk = async picked => {
    const s = spyDb(book([]));
    await reg(s.db, APP_ID, APP); await reg(s.db, WEB_ID, WEB, { phone: '0712000001', name: 'ASHA JUMA' });
    await reg(s.db, 'a9999999999999999', APP, { code: 'GMO1', phone: '0711000001' }); await reg(s.db, 'wgmo', WEB, { code: 'COL1', phone: '0711000002' });
    if (picked) await portalApi(s.db, ADMIN, 'linkRolesSet', { roles: picked });
    return s;
  };
  const REQS = [['api_callList', ['today']], ['api_callList', ['defaulters']], ['api_callSync', [[]]], ['api_callSync', [[{ ts: NOW - 60000, num: '0714000001', dur: 30, dir: 'out', outcome: 'CONNECTED' }]]]];
  const cost = async (s, dev, ctx, t) => {
    const out = [];
    for (const [fn, rest] of REQS) { const a = s.trips(), l = s.linkReads(); const r = await callApi(s.db, fn, [dev, ...rest], t, ctx); assert.equal(r.ok, true, fn); out.push([s.trips() - a, s.linkReads() - l]); }
    return out;
  };
  // THE INSTALLED APP: an officer and a leader, on a book with nothing picked, with another role picked and with ITS OWN role picked
  for (const dev of [APP_ID, 'a9999999999999999']) {
    const plain = await cost(await mk(null), dev, null, NOW);                     // no request context at all: the handlers as they were before the rule
    for (const picked of [null, ['PMO COLLECTION'], ['FIELD OFFICER', 'GMO']]) {
      for (const ctx of [APP, OLD_APP_PAGE, { ua: UA_CHROME }]) {
        const got = await cost(await mk(picked), dev, ctx, NOW);
        assert.deepEqual(got, plain, dev + ' ' + JSON.stringify(picked) + ' ' + JSON.stringify(ctx) + ': exactly the trips of before, and the rule\'s row never read');
      }
    }
    assert.ok(plain.every(c => c[1] === 0));
  }
  // A BROWSER (an unpicked role, so it works): the first request of a half minute reads the row once; the rest of the half minute nothing more
  for (const [dev, picked] of [[WEB_ID, null], [WEB_ID, ['GMO']], ['wgmo', null], ['wgmo', ['FIELD OFFICER']]]) {
    const plain = await cost(await mk(picked), dev, null, NOW);
    const s = await mk(picked);
    G.clearLinkRolesCache(s.db);
    const first = await cost(s, dev, WEB, NOW + 1000);
    assert.deepEqual(first.map(c => c[1]), [1, 0, 0, 0], dev + ' ' + JSON.stringify(picked) + ': the row is read once, by the first request');
    assert.equal(first[0][0], plain[0][0] + 1, 'and that one read is the whole of what the first request adds');
    for (let i = 1; i < REQS.length; i++) assert.ok(first[i][0] <= plain[i][0] + (dev === 'wgmo' && picked ? 2 : 0), dev + ' request ' + i + ': ' + first[i][0] + ' against ' + plain[i][0]);
    const again = await cost(s, dev, WEB, NOW + 20000);
    assert.deepEqual(again.map(c => c[1]), [0, 0, 0, 0], 'twenty seconds on: nothing');
    const later = await cost(s, dev, WEB, NOW + 31500);
    assert.deepEqual(later.map(c => c[1]), [1, 0, 0, 0], 'a new half minute: once more');
  }
});

test('HOPE LIVE IS GONE (handbook Part 185): its old door asks this rule nothing; a picked role\'s browser, the app and the admin are answered alike, and the picked roles are not read', async () => {
  const { LIVE_GONE } = await import('../api/_lib/call-core.js');
  const s = spyDb(book(['FIELD OFFICER', 'GMO', 'ADMIN', 'AUDITOR']));
  const live = (code, ctx) => callApi(s.db, 'api_widget', [code], NOW, ctx);
  for (const [code, ctx] of [['KON123', WEB], ['GMO1', WEB], ['GMO1', {}], ['KON123', APP], ['GMO1', OLD_APP_PAGE], ['COL1', WEB], ['ADM1', WEB], ['AUD1', WEB], ['NOPE', WEB]]) {
    assert.deepEqual(await live(code, ctx), { ...LIVE_GONE }, code + ': the one last answer, which is not "use the app" and not a figure');
  }
  assert.equal(s.linkReads(), 0, 'the rule\'s row is never read for a door that shows nothing');
  assert.equal(s.trips(), 0, 'and nothing else is read either');
});

test('THE CALL DOOR HANDS THE REQUEST\'S OWN EVIDENCE TO THE HANDLERS THAT LOOK AT IT: the page\'s word in the body, and the headers', async () => {
  const db = book(['FIELD OFFICER']);
  const call = (fn, args, via, ua, extra = {}) => run(callHandler, db, { method: 'POST', body: { fn, args, ...(via ? { via } : {}) }, headers: { 'user-agent': ua || UA_CHROME, ...extra } });
  let r = await call('api_callRegister', [WEB_ID, 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], 'web');
  assert.equal(r.statusCode, 403); assert.deepEqual(r.body, { ok: false, error: G.APP_ONLY_WORDS, appOnly: true });
  r = await call('api_callRegister', [WEB_ID, 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026']);
  assert.equal(r.statusCode, 403, 'a browser\'s page from before the rule');
  r = await call('api_callRegister', ['d-odd', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], undefined, UA_CHROME, { 'x-requested-with': G.APP_PACKAGE });
  assert.equal(r.statusCode, 200, 'Android\'s own header reaches the rule'); assert.equal(r.body.ok, true);
  r = await call('api_callBoot', ['d-odd'], 'web');
  assert.equal(r.statusCode, 200); assert.equal(r.body.error, 'APP_ONLY', 'the body\'s word reaches the boot');
  r = await call('api_callBoot', ['d-odd'], 'app', UA_WEBVIEW);
  assert.equal(r.body.ok, true);
  r = await call('api_widget', ['KON123'], 'web'); assert.equal(r.statusCode, 200); assert.equal(r.body.gone, true, 'HOPE Live is gone: its old door answers the same last thing through the route too');
  const src = await readFile(new URL('../api/call.js', import.meta.url), 'utf8');
  assert.match(src, /return callApi\(db, fn, args, undefined, evidenceOf\(req\)\);/, "the evidence and nothing else (the network address went with HOPE Live's door, the one place that wrote it down)");
});

/* ============================================================================================ a lost phone is not this rule's */

test('A LOST PHONE (lost-phone.js) IS NEVER TURNED AWAY BY THIS RULE, AND ITS MARK IS NEVER A ROLE: from a browser its code is answered the outage words and never "use the app", its handset is never put out, the card does not offer the mark, and a row edited by hand cannot pick it', async () => {
  // The mark is dropped from the picked roles however it is typed, even off a row edited by hand.
  assert.deepEqual(G.parseLinkRoles(JSON.stringify(['SIMU IMEPOTEA', 'GMO', ' simu  imepotea ', 'Simu Imepotea'])), ['GMO']);
  assert.deepEqual(G.parseLinkRoles('SIMU IMEPOTEA'), []);
  assert.deepEqual(G.parseLinkRoles('GMO, simu imepotea; OPM'), ['GMO', 'OPM']);
  assert.equal(G.rolePicked(G.parseLinkRoles(['SIMU IMEPOTEA']), 'SIMU IMEPOTEA'), false);

  const LOST_WEB_ID = 'wlost00000000001', OFF_WEB_ID = 'wofficer00000001';
  const db = book(['GMO', 'FIELD OFFICER', 'PMO COLLECTION', 'SIMU IMEPOTEA'], {
    call_users: [
      { user_id: 'Ugmo', device_id: WEB_ID, name: 'A GMO', role: 'GMO', team: 'KONGOWE', is_leader: true, leader_teams: ['KONGOWE'], active: true, phone: '0700000001', last_sync: null, last_ts: 0 },
      { user_id: 'Uoff', device_id: OFF_WEB_ID, name: 'JUMA O', role: 'OFFICER', team: 'KONGOWE', is_leader: false, leader_teams: null, active: true, phone: '0700000002', last_sync: null, last_ts: 0 },
      // an OFFICER's handset made lost by hand (the role typed on the officer form): its kind, FIELD OFFICER, is picked
      { user_id: 'Ulost', device_id: LOST_WEB_ID, name: 'SALIM S', role: 'Simu Imepotea', team: 'KONGOWE', is_leader: false, leader_teams: null, active: true, phone: '0700000003', last_sync: null, last_ts: 0 },
    ],
    followup_status: [{ ref: 'R1', team: 'KONGOWE', full_name: 'CUST ONE', arrears: 5000, status: 'DEFAULTER', contact: '0711111111' }],
  });
  const web = (handler, req) => run(handler, db, { ...req, headers: { 'user-agent': UA_CHROME, ...(req.headers || {}) } });
  const callWeb = (fn, args) => web(callHandler, { method: 'POST', body: { fn, args, via: 'web' } });
  const portalWeb = (code, fn, args) => web(portalHandler, { method: 'POST', body: { code, fn, args, via: 'web' } });
  const meWeb = code => web(meHandler, { query: { code, via: 'web' } });

  // BEFORE the phone is lost, the rule is the rule: the GMO's code and the GMO's browser handset are turned away, and so is an officer's browser.
  let r = await meWeb('GMO1');
  assert.equal(r.statusCode, 403); assert.equal(r.body.appOnly, true);
  assert.equal((await callWeb('api_callBoot', [WEB_ID])).body.error, 'APP_ONLY');
  assert.equal((await callWeb('api_callBoot', [OFF_WEB_ID])).body.error, 'APP_ONLY');
  assert.equal((await callWeb('api_callList', [OFF_WEB_ID, 'defaulters'])).statusCode, 403);

  // THE ONE PRESS, by the admin, from a desktop browser (an admin is never asked).
  const press = await run(portalHandler, db, { method: 'POST', body: { code: 'ADM1', fn: 'phoneLost', args: { code: 'GMO1', newCode: 'GMONEW7' }, via: 'web' }, headers: { 'user-agent': UA_DESKTOP } });
  assert.equal(press.statusCode, 200, JSON.stringify(press.body));
  LP.clearLostSeenMemo();

  /* THE LOST CODE, FROM A BROWSER. It is answered as a lost phone is answered everywhere: a sign-in that holds nothing at /api/me, its position
     taken at the portal's door, the outage words for everything else. Never 403, never `appOnly` (the words that say "use the installed app" put a
     browser out), and the rule's row is not read for it at all. */
  const s = spyDb(db);
  r = await run(meHandler, s.db, { query: { code: 'GMO1', via: 'web' }, headers: { 'user-agent': UA_CHROME } });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.appOnly, undefined); assert.deepEqual(r.body.tabs, []);
  r = await run(portalHandler, s.db, { method: 'POST', body: { code: 'GMO1', fn: 'officerBeat', args: { lat: -6.8, lng: 39.2 }, via: 'web' }, headers: { 'user-agent': UA_CHROME } });
  assert.equal(r.statusCode, 200, 'its position report is taken, from wherever it comes: ' + JSON.stringify(r.body));
  for (const fn of ['dashboardFull', 'followup', 'pushPending', 'monthStrip', 'noSuchFunction']) {
    r = await run(portalHandler, s.db, { method: 'POST', body: { code: 'GMO1', fn, args: {}, via: 'web' }, headers: { 'user-agent': UA_CHROME } });
    assert.equal(r.statusCode, 503, fn + ': ' + JSON.stringify(r.body)); assert.deepEqual(r.body, { ok: false, error: LP.LOST_WALL_WORDS }, fn + ': the outage words, and no word of this rule');
  }
  r = await run(dashboardHandler, s.db, { query: { code: 'GMO1', via: 'web' }, headers: { 'user-agent': UA_CHROME } });
  assert.equal(r.statusCode, 503); assert.deepEqual(r.body, { ok: false, error: LP.LOST_WALL_WORDS });
  assert.equal(s.linkReads(), 0, 'the rule\'s row is never read for a lost phone\'s code');
  assert.equal(db._dump('access_codes').find(c => c.code === 'GMO1').last_lat, -6.8, 'and the position landed');

  // THE PERSON, with the new code, is still a GMO: the rule is theirs as before (a browser no, the app yes).
  r = await meWeb('GMONEW7');
  assert.equal(r.statusCode, 403); assert.equal(r.body.appOnly, true);
  r = await run(meHandler, db, { query: { code: 'GMONEW7', via: 'app' }, headers: { 'user-agent': UA_WEBVIEW } });
  assert.equal(r.statusCode, 200); assert.equal(r.body.role, 'GMO');

  /* THE LOST HANDSETS, IN A BROWSER: the leader's (moved onto a row of its own by the press) and the officer's (made lost by hand). Neither is put
     out, at its boot, at a list or at its ping: a page that is put out forgets its handset id and is never heard again. Each sees nothing. */
  for (const [dev, what] of [[WEB_ID, 'the leader\'s handset, lost by the press'], [LOST_WEB_ID, 'an officer\'s handset, lost by hand']]) {
    const row = db._dump('call_users').find(u => u.device_id === dev);
    assert.ok(row && LP.isLostRole(row.role), what + ' is a lost handset: ' + JSON.stringify(row && row.role));
    const boot = await callWeb('api_callBoot', [dev]);
    assert.equal(boot.statusCode, 200, what); assert.equal(boot.body.ok, true, what + ' boots: ' + JSON.stringify(boot.body).slice(0, 160));
    assert.notEqual(boot.body.error, 'APP_ONLY'); assert.deepEqual(boot.body.teams, []);
    const list = await callWeb('api_callList', [dev, 'defaulters']);
    assert.equal(list.statusCode, 200, what + ', a list: ' + JSON.stringify(list.body).slice(0, 160)); assert.deepEqual(list.body.rows, []);
    const ping = await callWeb('api_callSync', [dev, []]);
    assert.equal(ping.statusCode, 200, what + ', its ping: ' + JSON.stringify(ping.body).slice(0, 160)); assert.equal(ping.body.ok, true);
    assert.ok(db._dump('call_users').find(u => u.device_id === dev).last_sync, what + ': and the ping is stamped (it is heard)');
  }
  // An ordinary officer's browser is still turned away, exactly as before.
  assert.equal((await callWeb('api_callBoot', [OFF_WEB_ID])).body.error, 'APP_ONLY');
  r = await callWeb('api_callSync', [OFF_WEB_ID, []]);
  assert.equal(r.statusCode, 403); assert.equal(r.body.appOnly, true);

  /* THE CARD AND ROLES & ACCESS: a code carries the mark now, and it is not a role. It is not offered to be picked, it is not shown as a name left
     on the row, it cannot be saved, and Roles & access does not list it with a row of boxes that could do nothing. */
  const card = await portalApi(db, ADMIN, 'linkRolesGet', {});
  assert.ok(!card.roles.some(x => LP.isLostRole(x.role)), 'not offered: ' + card.roles.map(x => x.role).join(', '));
  assert.ok(!card.stale.some(x => LP.isLostRole(x)), 'not listed as a stale name either');
  assert.deepEqual(card.roles.filter(x => x.picked).map(x => x.role).sort(), ['FIELD OFFICER', 'GMO', 'PMO COLLECTION']);
  await assert.rejects(() => portalApi(db, ADMIN, 'linkRolesSet', { roles: ['GMO', 'SIMU IMEPOTEA'] }), e => e.status === 400 && /no such role/.test(e.message));
  const codes = await portalApi(db, ADMIN, 'accessCodes', {});
  assert.ok(codes.rows.some(x => x.code === 'GMO1' && x.lost === true), 'the code is listed as a lost phone');
  assert.ok(!codes.roles.some(x => LP.isLostRole(x.role)), 'and its mark is not listed among the roles: ' + codes.roles.map(x => x.role).join(', '));
  assert.ok(codes.roles.some(x => x.role === 'GMO'), 'the person\'s role is, as before');
  /* WHERE SOMEBODY MADE A ROW OF THAT NAME in Roles & access (thinking the mark needs granting): Roles & access goes on showing the row, so that it
     can be seen and deleted, and this card still does not offer it, with or without a code that carries it. */
  const db2 = book(['GMO'], { roles: tables().roles.concat([{ role: 'Simu Imepotea', tabs: ['dashboard'] }]) });
  const card2 = await portalApi(db2, ADMIN, 'linkRolesGet', {});
  assert.ok(!card2.roles.some(x => LP.isLostRole(x.role)), 'a row of that name is not offered: ' + card2.roles.map(x => x.role).join(', '));
  assert.ok((await portalApi(db2, ADMIN, 'accessCodes', {})).roles.some(x => x.role === 'Simu Imepotea'), 'Roles & access still shows the row somebody made');
  await assert.rejects(() => portalApi(db2, ADMIN, 'linkRolesSet', { roles: ['Simu Imepotea'] }), e => e.status === 400 && /no such role/.test(e.message));
});

/* ============================================================================================ Settings: the pick */

test('THE SETTINGS CARD\'S LIST: every role that exists (the list Roles & access draws), which are picked, and which can open Settings and so are never offered; admin only', async () => {
  const db = book(['GMO', 'ADMIN', 'OPERATIONS', 'GONE ROLE']);
  const out = await portalApi(db, ADMIN, 'linkRolesGet', {});
  assert.equal(out.key, 'APP_ONLY_ROLES');
  const by = Object.fromEntries(out.roles.map(r => [r.role, r]));
  assert.deepEqual(Object.keys(by).sort(), ['ADMIN', 'AUDITOR', 'FIELD OFFICER', 'GMO', 'OPERATIONS', 'PMO COLLECTION']);
  assert.deepEqual(by.GMO, { role: 'GMO', picked: true, never: false, teamCodes: false, codes: 1 });
  assert.deepEqual(by['FIELD OFFICER'], { role: 'FIELD OFFICER', picked: false, never: false, teamCodes: true, codes: 0 });
  assert.equal(by.ADMIN.never, true); assert.equal(by.ADMIN.picked, false, 'named on the row by hand: still never, and not shown as picked');
  assert.equal(by.AUDITOR.never, true, 'a view-only role holds Settings');
  assert.equal(by.OPERATIONS.never, true, 'a role ticked for Settings'); assert.equal(by.OPERATIONS.picked, false);
  assert.deepEqual(out.stale, ['GONE ROLE'], 'a name that is no role any more is shown');
  for (const u of [GMO, OFFICER]) await assert.rejects(() => portalApi(db, u, 'linkRolesGet', {}), e => e.status === 403);
  assert.equal((await portalApi(db, AUDITOR, 'linkRolesGet', {})).roles.length, 6, 'a view-only code may look');
});

test('THE PICK IS SAVED WHOLE, AS THE ROLES\' OWN SPELLINGS, AND TAKES EFFECT AT ONCE; a name that is no role and a role that can open Settings are refused in words, and nothing is saved', async () => {
  const db = book([]);
  assert.equal(await G.requireLinkAllowed(db, OFFICER, WEB, NOW), true);
  let out = await portalApi(db, ADMIN, 'linkRolesSet', { roles: ['field officer', ' gmo ', 'GMO', 'FIELD OFFICER'] });
  assert.deepEqual(out, { picked: ['FIELD OFFICER', 'GMO'] });
  assert.equal(db._dump('settings').find(r => r.key === G.LINK_KEY).value, '["FIELD OFFICER","GMO"]');
  await assert.rejects(() => G.requireLinkAllowed(db, OFFICER, WEB, NOW), e => e.appOnly === true, 'the very next sign-in on this server follows it (the memo was dropped)');
  for (const [roles, words] of [[['NO SUCH ROLE'], /There is no such role: NO SUCH ROLE/], [['ADMIN'], /can open Settings/], [['Auditor'], /can open Settings/], [['OPERATIONS'], /can open Settings/],
    [[7], /must be text/], [[null], /must be text/], [[['GMO']], /must be text/]]) {
    await assert.rejects(() => portalApi(db, ADMIN, 'linkRolesSet', { roles }), e => e.status === 400 && words.test(e.message), JSON.stringify(roles));
  }
  for (const bad of [undefined, null, {}, { roles: 'GMO' }, { roles: { 0: 'GMO' } }]) await assert.rejects(() => portalApi(db, ADMIN, 'linkRolesSet', bad), e => e.status === 400);
  await assert.rejects(() => portalApi(db, ADMIN, 'linkRolesSet', { roles: Array.from({ length: G.LINK_MAX_ROLES + 1 }, () => 'GMO') }), e => e.status === 400);
  assert.equal(db._dump('settings').find(r => r.key === G.LINK_KEY).value, '["FIELD OFFICER","GMO"]', 'a refused save changed nothing');
  out = await portalApi(db, ADMIN, 'linkRolesSet', { roles: [] });
  assert.deepEqual(out, { picked: [] });
  assert.equal(await G.requireLinkAllowed(db, OFFICER, WEB, NOW), true, 'and the browser is let back in at once');
});

test('ONLY AN ADMIN MAY SAVE THE PICK; a view-only code is refused at the one door; it is on the audit record; a row edited through the Settings rows takes effect at once too', async () => {
  const db = book(undefined);                                               // a book that has never held the row
  for (const u of [GMO, OFFICER]) await assert.rejects(() => portalApi(db, u, 'linkRolesSet', { roles: ['GMO'] }), e => e.status === 403);
  await assert.rejects(() => portalApi(db, AUDITOR, 'linkRolesSet', { roles: ['GMO'] }), e => e.status === 403, 'a view-only code changes nothing');
  assert.ok(!db._dump('settings').some(r => r.key === G.LINK_KEY), 'nothing was written');
  await portalApi(db, ADMIN, 'linkRolesSet', { roles: ['GMO'] });
  await new Promise(r => setTimeout(r, 20));
  const line = db._dump('audit_log').find(a => a.fn === 'linkRolesSet' || a.action === 'linkRolesSet');
  assert.ok(line, 'the save is on the audit record: ' + JSON.stringify(db._dump('audit_log').map(a => a.fn || a.action)));
  const { AUDITED } = await import('../api/_lib/audit.js');
  assert.ok(AUDITED.has('linkRolesSet')); assert.ok(!AUDITED.has('linkRolesGet'), 'the list is a read');
  // the generic Settings row editor drops the memo as well
  await assert.rejects(() => G.requireLinkAllowed(db, GMO, WEB, NOW), e => e.appOnly === true);
  await portalApi(db, ADMIN, 'settingSet', { key: G.LINK_KEY, value: '["FIELD OFFICER"]' });
  assert.equal(await G.requireLinkAllowed(db, GMO, WEB, NOW), true, 'settingSet: at once');
  await assert.rejects(() => G.requireLinkAllowed(db, OFFICER, WEB, NOW), e => e.appOnly === true);
  await portalApi(db, ADMIN, 'settingDelete', { key: G.LINK_KEY });
  assert.equal(await G.requireLinkAllowed(db, OFFICER, WEB, NOW), true, 'settingDelete: at once');
});

/* ============================================================================================ the pages */

const VIA_EXPR = "(window.HopeCalls && window.HopeCalls.getDeviceId) ? 'app' : 'web'";
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '');

test('EVERY PAGE SAYS WHERE IT RUNS BY THE SAME ONE TEST (the app\'s bridge in the window), on its sign-in and on its requests to the doors that ask', async () => {
  const pub = f => readFile(new URL('../public/' + f, import.meta.url), 'utf8');
  for (const f of ['app.html', 'call.html', 'home.html', 'dashboard.html', 'upload.html']) {
    const src = await pub(f);
    assert.equal(src.split("function hopeVia_(){ return " + VIA_EXPR + "; }").length, 2, f + ' defines the one test, once');
  }
  assert.ok((await pub('mod/claudian.js')).includes("via: " + VIA_EXPR), 'the helper says it by the same test');
  const app = strip(await pub('app.html'));
  assert.match(app, /body: JSON\.stringify\(\{ code:S\.code, fn:fn, args:args\|\|\{\}, workspace:S\.workspace, via:hopeVia_\(\) \}\)/, 'every portal request');
  // Six, not five, since leaderStaffIdSet's own Save (15 Dec 2026): the typed sign-in, the
  // stored-code sign-in, the HOPE LOAN switch refetch, the version poll, the deck refetch, and
  // now a leader's own link-then-refresh -- a real identity moment, so it says where it runs too.
  assert.equal((app.match(/\/api\/me\?code=/g) || []).length, 6, 'the portal page asks who it is in six places');
  assert.equal((app.match(/\/api\/me\?code='\s*\+\s*encodeURIComponent\((?:code|saved|S\.code)\)\s*\+\s*'(?:&zone=1)?&via='\s*\+\s*hopeVia_\(\)/g) || []).length, 6, 'and each says where it runs');
  const call = strip(await pub('call.html'));
  assert.match(call, /body: JSON\.stringify\(\{ fn: fn, args: args, workspace: S\.workspace, code: S\.wsCode, via: hopeVia_\(\) \}\)/, 'every call request says it (the installed app is never asked anything more)');
  const home = strip(await pub('home.html'));
  assert.equal((home.match(/\/api\/me\?code=/g) || []).length, 2); assert.equal((home.match(/\/api\/me\?code=' \+ encodeURIComponent\((?:code|saved)\) \+ '&via=' \+ hopeVia_\(\)/g) || []).length, 2);
  assert.match(strip(await pub('dashboard.html')), /\/api\/dashboard\?code=' \+ encodeURIComponent\(code\) \+ '&via=' \+ hopeVia_\(\)/);
  const up = strip(await pub('upload.html'));
  const portalCalls = up.split("'/api/portal'").slice(1).map(x => x.slice(0, 400));
  assert.equal(portalCalls.length, 5);
  for (const c of portalCalls) assert.match(c, /via: hopeVia_\(\)/, 'each of the upload page\'s portal calls: ' + c.slice(0, 80));
  const uploadCall = up.split("'/api/upload'")[1].slice(0, 600);
  assert.ok(!/hopeVia_|via:/.test(uploadCall), 'the upload itself carries nothing new');
});

test('THE PORTAL PAGE TELLS THE REFUSAL FROM A CLOSED SYSTEM AND FROM A WRONG CODE: appOnly is asked BEFORE the closed-system page, and the sign-in box says the server\'s words', async () => {
  const app = await readFile(new URL('../public/app.html', import.meta.url), 'utf8');
  const iApp = app.indexOf("if (x.status === 403 && x.body && x.body.appOnly === true){"), iClosed = app.indexOf("if (x.status === 403 && x.body && /HOPE Calls/.test(String(x.body.error||''))){");
  assert.ok(iApp > 0 && iClosed > 0 && iApp < iClosed, 'the app-only refusal is told first: its words name HOPE Calls too');
  assert.match(app, /function appOnlyPage_\(msg\)\{\n  helperForget_\(\);\n  store\('hopeCode', null\);/, 'the stored code goes, so the browser does not ask again at every load');
  assert.match(app, /if \(x\.status<200\|\|x\.status>=300\|\|x\.body\.ok===false\)\{ signInSaid_\(x\.body\); return; \}/);
  // (since handbook Part 334 the same line also tells a kept code of a role that now signs in with each person's own staff ID: `needId`)
  assert.match(app, /if \(x\.body && \(x\.body\.appOnly === true \|\| x\.body\.needId\)\) signInSaid_\(x\.body\);/, 'a stored code that is turned away is told why, not left at an empty box');
  // signInSaid_ run on a stand-in: the words as TEXT, and the way to the app only for appOnly
  const fn = app.match(/function signInSaid_\(body\)\{[\s\S]*?\n\}/)[0];
  const made = [];
  const el = { textContent: '', kids: [], appendChild(k) { this.kids.push(k); } };
  // the page as it is BEFORE brand.js has loaded (no HOPEId): the function must work all the same, and leave a refusal where brand.js finds it (hopeIdBody)
  const win = {};
  const ctx = vm.createContext({ $: () => el, document: { createElement: t => { const n = { tag: t, style: {} }; made.push(n); return n; } }, apkLink_: id => { ctx.asked = id; }, window: win });
  vm.runInContext(fn, ctx);
  ctx.signInSaid_({ error: '<b>x</b> ' + G.APP_ONLY_WORDS, appOnly: true });
  assert.equal(el.textContent, '<b>x</b> ' + G.APP_ONLY_WORDS, 'the words are set as text, never as markup');
  assert.equal(ctx.asked, 'apkGetIn'); assert.equal(made.filter(n => n.tag === 'a').length, 1); assert.equal(made.find(n => n.tag === 'a').style.display, 'none', 'the link shows only once the address is known');
  el.kids = []; made.length = 0; ctx.asked = null;
  ctx.signInSaid_({ error: 'Invalid access code.' });
  assert.equal(el.textContent, 'Invalid access code.'); assert.equal(made.length, 0, 'a wrong code gets no link'); assert.equal(ctx.asked, null);
  ctx.signInSaid_(null); assert.equal(el.textContent, 'Msimbo si sahihi.');
  // the link is only ever an https address the server's own app-version answers
  assert.match(app, /if \(a && \/\^https:\\\/\\\/\/\.test\(u\)\) \{ a\.href = u; a\.style\.display = ''; \}/);
});

test('THE CALL PAGE SAYS IT AT ITS LOGIN AND AT ITS SIGN-IN, in the server\'s words, and keeps the sign-in box (an office role may still sign in on that browser)', async () => {
  const call = await readFile(new URL('../public/call.html', import.meta.url), 'utf8');
  assert.match(call, /\$\('#scrRegister'\)\.classList\.remove\('hide'\);\n[^\n]*\n    if \(d && d\.error === 'APP_ONLY'\) appOnlySay_\(d\.message\);/, 'at the boot, where the sign-in screen is shown');
  assert.match(call, /if \(APP_ONLY_RE_\.test\(String\(e\)\)\) \{ appOnlySay_\(String\(e\)\); return; \}/, 'at the sign-in');
  const fn = call.match(/function appOnlySay_\(msg\)\{[\s\S]*?\n\}/)[0];
  const box = { innerHTML: '' };
  const ctx = vm.createContext({ $: () => box, esc: s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), window: {}, fetch: () => ({ then() { return this; }, catch() { return this; } }), document: {} });
  vm.runInContext(fn, ctx);
  ctx.appOnlySay_('<img src=x onerror=1> ' + G.APP_ONLY_WORDS);
  assert.ok(!/<img/.test(box.innerHTML), 'the words are drawn as text');
  assert.match(box.innerHTML, /^<div class="err">/); assert.match(box.innerHTML, /id="apkGet"[^>]*style="display:none/, 'the link shows only once the address is known');
  ctx.appOnlySay_('');
  assert.match(box.innerHTML, /app ya HOPE Calls tu/, 'with no words from the server the page has its own');
  assert.ok(!/id="scrRegister"[^>]*hide[\s\S]{0,200}APP_ONLY/.test(call));
});

test('THE CALL PAGE PUTS AN OPEN BROWSER OUT WHEN THE SERVER SAYS SO: what it remembers goes, the helper forgets, ONE reload, and never before it stops being "entered"', async () => {
  const call = await readFile(new URL('../public/call.html', import.meta.url), 'utf8');
  // the one place every request's answer passes: a refusal that says appOnly puts the page out, then fails the request as before
  assert.match(strip(call), /else \{\s*if \(x\.body && x\.body\.appOnly === true\) appOnlyOut_\(\);[^\n]*\n\s*rej\(\(x\.body && x\.body\.error\) \|\| \('HTTP ' \+ x\.status\)\);\s*\}/, 'srv: asked of every refused request, before the request is failed');
  assert.equal(strip(call).split('appOnlyOut_()').length, 3, 'defined once and called from that one place');
  const fn = call.match(/function appOnlyOut_\(\)\{[\s\S]*?\n\}/)[0];
  const mk = (over = {}) => {
    const log = [];
    const ctx = vm.createContext({
      S: { entered: true },
      BOOT_LS_KEY: 'hcBoot_v1', SUM_LS_KEY: 'hcDaySummary_v1', UI_LS_KEY: 'hcUi_v1', CACHE_LS_KEY: 'hcListCache_v1',
      localStorage: { removeItem: k => { if (over.storageThrows) throw new Error('blocked'); log.push('rm ' + k); } },
      claudianForget_: () => { if (over.forgetThrows) throw new Error('no helper'); log.push('forget'); },
      location: { reload: () => { log.push('reload entered=' + ctx.S.entered); } },
    });
    vm.runInContext(fn, ctx);
    return { ctx, log };
  };
  let t = mk();
  t.ctx.appOnlyOut_();
  assert.deepEqual(t.log, ['rm hcBoot_v1', 'rm hcDaySummary_v1', 'rm hcUi_v1', 'rm hcListCache_v1', 'forget', 'reload entered=false'],
    'the stored boot answer, the day summary, the place and the cached lists go; the helper forgets; then the reload, with "entered" already false (pagehide must not save this officer\'s place back)');
  t.ctx.appOnlyOut_(); t.ctx.appOnlyOut_();
  assert.equal(t.log.filter(x => x.startsWith('reload')).length, 1, 'several refusals in one breath (a list and a ping) are ONE reload');
  // at the sign-in itself (not entered) the form shows the words: nothing is cleared and nothing reloads
  t = mk(); t.ctx.S.entered = false; t.ctx.appOnlyOut_();
  assert.deepEqual(t.log, []);
  // a browser whose storage is blocked, or a page with no helper: still out
  t = mk({ storageThrows: true }); t.ctx.appOnlyOut_();
  assert.deepEqual(t.log, ['forget', 'reload entered=false']);
  t = mk({ forgetThrows: true }); t.ctx.appOnlyOut_();
  assert.equal(t.log[t.log.length - 1], 'reload entered=false');
  // the handset's own id is NOT forgotten: the browser stays the same handset, so taking the tick off lets it straight back in
  assert.ok(!/hcDev/.test(fn), 'the handset id stays');
});

test('THE SETTINGS CARD DRAWS THE SERVER\'S ANSWER AND DECIDES NOTHING: a tick for each role, off for one that can open Settings, the state, and a failure said on the card', async () => {
  const admin = await readFile(new URL('../public/mod/admin.js', import.meta.url), 'utf8');
  const fn = admin.match(/function linkRolesCard_\(lr\)\{[\s\S]*?\n\}/)[0];
  const ctx = vm.createContext({ esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) });
  vm.runInContext(fn, ctx);
  const html = ctx.linkRolesCard_({ key: 'APP_ONLY_ROLES', stale: ['OLD <b>ROLE</b>'], roles: [
    { role: 'ADMIN', picked: false, never: true, teamCodes: false, codes: 1 },
    { role: 'FIELD OFFICER', picked: true, never: false, teamCodes: true, codes: 0 },
    { role: 'GMO "x"<i>', picked: false, never: false, teamCodes: false, codes: 3 },
    { role: 'OPM', picked: true, never: false, teamCodes: false, codes: 1 },
  ] });
  const boxes = [...html.matchAll(/<input type="checkbox" class="lrcb" value="([^"]*)"( checked)?( disabled)?>/g)].map(m => [m[1], !!m[2], !!m[3]]);
  assert.deepEqual(boxes, [['ADMIN', false, true], ['FIELD OFFICER', true, false], ['GMO &quot;x&quot;&lt;i&gt;', false, false], ['OPM', true, false]], 'the ticks are the server\'s, a never-role cannot be ticked, a name is text');
  assert.match(html, /id="lrState">VYEO 2 KWA APP TU \/ 2 ROLES APP ONLY</); assert.match(html, /id="lrSave"/);
  assert.match(html, /every team code/); assert.match(html, /misimbo 3 \/ 3 codes/); assert.match(html, /misimbo 1 \/ 1 code</);
  assert.match(html, /A browser that is already in is put out too: the portal at its next click, HOPE Calls within a few minutes\./, 'the card says what a tick does to a browser that is already in');
  assert.match(html, /A TV that shows the Presentation with a ticked role's code is a browser as well/, 'and to a wall display');
  assert.match(html, /does not stop a person who deliberately forges a request to look like the app/, 'and what it cannot stop');
  assert.match(html, /OLD &lt;b&gt;ROLE&lt;\/b&gt;/, 'a stale name is shown as text');
  assert.ok(!/<i>|<b>ROLE/.test(html));
  const none = ctx.linkRolesCard_({ roles: [{ role: 'GMO', picked: false, never: false, teamCodes: false, codes: 0 }], stale: [] });
  assert.match(none, /HAKUNA KILICHOCHAGULIWA \/ NOTHING PICKED/); assert.match(none, /class="chip ok"/);
  const one = ctx.linkRolesCard_({ roles: [{ role: 'GMO', picked: true, never: false, teamCodes: false, codes: 0 }], stale: [] });
  assert.match(one, /VYEO 1 KWA APP TU \/ 1 ROLE APP ONLY/);
  for (const bad of [null, undefined, {}, { failed: 'Seva <haijibu>' }]) {
    const h = ctx.linkRolesCard_(bad);
    assert.match(h, /could not be read for now/); assert.ok(!/id="lrSave"/.test(h), 'no Save on a card that could not be read'); assert.ok(!/<haijibu>/.test(h));
  }
  // loaded beside the other answers, and its failure never takes Settings down
  // (the pin is on the read and its catch, not on what stands after it in the wave: Settings also reads the teams, handbook Part 251)
  assert.match(admin, /srv\('linkRolesGet'\)\.catch\(function\(e\)\{ return \{ failed: String\(\(e && e\.message\) \|\| e\) \}; \}\)[,\]]/);
  assert.match(admin, /\+ linkRolesCard_\(lr\)/);
  const app = await readFile(new URL('../public/app.html', import.meta.url), 'utf8');
  assert.match(app, /var lrSave = document\.getElementById\('lrSave'\);\n  if \(lrSave\) lrSave\.onclick = function\(\)\{/, 'wired by wireForms on every paint, an on-handler only');
  assert.match(app, /if \(boxes\[i\]\.checked && !boxes\[i\]\.disabled\) \{ roles\.push\(boxes\[i\]\.value\); if \(!boxes\[i\]\.defaultChecked\) added\.push\(boxes\[i\]\.value\); \}/);
  assert.match(app, /if \(added\.length && !confirm\(/, 'it asks first only when a role is being added');
  assert.match(app, /srv\('linkRolesSet', \{ roles: roles \}\)/);
});
