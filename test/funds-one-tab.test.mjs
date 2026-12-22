/* FUNDS AND FINANCE ARE ONE TAB EACH IN THE LEFT MENU (handbook Part 256).

     "About funds I didn't mean the a division but literally taking all services into a single tab in the nav pane.. the objective was to reduce no of tabs"
                                                                                                                              -- the owner, 14 Dec 2026
     "Funds grouping was meant for those I stated to be in a single tab not making another division in the left nav"            -- the owner, 21 Dec 2026

   Part 220 had drawn a sub-heading, "Fedha / Funds", with the services listed beneath it: nine entries in the menu where there were nine. Now the menu has
   TWO entries, Funds (advance request, imprest request, accommodation) and Finance (summary, advance and imprest approval, the three reports, imprest check, the points report), and
   the services are the buttons of a bar at the top of each screen. They are still tabs of their own: the same ids, the same gates, the same ticks on Roles &
   access; a group is never a grant (allowed() is true for a group when one of its services is).

   What is run here is the page's OWN code (the menu, the group helpers, allowed()) over every one of the 4,096 combinations of the twelve services a role can hold;
   what the browser draws is held by tools/browser-checks/portal-funds-one-tab.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const ADMIN_MOD = fs.readFileSync(path.join(ROOT, 'public/mod/admin.js'), 'utf8');

const FUNDS = ['advreq', 'impreq', 'accom'];
// Part 271 (22 Dec 2026): the bundle requests (the accountants' list of minutes and MB asked for) are a twelfth service, the last button of Finance; the usage alone is the menu entry bundlerep, in the Management part of the menu, on Call Reports' tab (it has no tick of its own)
const FINANCE = ['finsum', 'advappr', 'advrep', 'impappr', 'imprep', 'impchk', 'accomrep', 'pointsrep', 'bundle'];
const SERVICES = FUNDS.concat(FINANCE);

/** Text of the page between two markers; each marker must be there exactly once. */
function between(src, from, to) {
  const i = src.indexOf(from), j = src.indexOf(to, i + from.length);
  assert.ok(i >= 0 && src.indexOf(from, i + 1) < 0, 'the page has "' + from.slice(0, 50) + '" once');
  assert.ok(j > i, 'and "' + to.slice(0, 50) + '" after it');
  return src.slice(i, j);
}

const NAV_SRC = /var NAV = \[[\s\S]*?\n\];/.exec(APP)[0];
const ORDER_SRC = /var MGMT_ORDER = \[[\s\S]*?\];/.exec(APP)[0];
const ALLOWED_SRC = between(APP, 'function isLoanId_(id)', '/** The first tab this person actually holds');
const HIDDEN_SRC = /var HIDDEN_VIEWS = \[[^\]]*\];/.exec(APP)[0];
const NAVFN_SRC = between(APP, 'function buildNav(){', '/* =====================================================================================\n   SCREENS THAT LOAD WHEN THEIR TAB OPENS.');

/** The page's menu code in a window of its own, with a stand-in page. `held` is what the role was ticked for (the admin is passed as role ADMIN). */
function world(held, role) {
  const drawn = [], went = [];
  const mk = () => ({ _a: {}, children: [], innerHTML: '', className: '', textContent: '', setAttribute(k, v) { this._a[k] = v; }, getAttribute(k) { return this._a[k]; },
    appendChild(c) { this.children.push(c); } });
  const nav = mk();
  const win = {
    S: { me: { role: role || 'USER', tabs: held, hopeLoanAvailable: false }, view: '', paneLast: {} },
    NAV_LOAN: [], esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
    $: sel => (sel === '#nav' ? nav : mk()), document: { createElement: () => mk() }, go: id => went.push(id),
  };
  vm.createContext(win);
  vm.runInContext([NAV_SRC, ORDER_SRC, HIDDEN_SRC, ALLOWED_SRC, NAVFN_SRC].join('\n'), win);
  const entries = () => { drawn.length = 0; nav.children.length = 0; win.buildNav();
    return nav.children.filter(c => c._a['data-v']).map(c => ({ id: c._a['data-v'], label: /<span>([^<]*)<\/span>/.exec(c.innerHTML)[1], click: () => c.onclick() })); };
  return { win, entries, went, nav };
}
const labelOf = id => /* the NAV label of an id, read out of the page */ new RegExp("\\{ id:'" + id + "',[^\\n]*?label:'([^']*)'").exec(NAV_SRC)[1];

test('THE MENU HAS TWO ENTRIES FOR TWELVE SERVICES: no sub-heading, no service drawn as an entry of its own, and the old divider code is gone', () => {
  assert.ok(!/\bgroup:\s*'/.test(NAV_SRC), 'no NAV entry carries the Part 220 group: label any more');
  const build = NAVFN_SRC;
  assert.ok(!/\.group\b|subhead|navsub/.test(build), 'buildNav has no sub-heading renderer');
  const w = world([], 'ADMIN');
  const ids = w.entries().map(e => e.id);
  for (const s of SERVICES) assert.ok(!ids.includes(s), s + ' is never an entry of the menu: it is a button of its group');
  assert.equal(ids.filter(i => i === 'grp_funds').length, 1, 'Funds once');
  assert.equal(ids.filter(i => i === 'grp_finance').length, 1, 'Finance once');
  assert.ok(ids.indexOf('grp_funds') < ids.indexOf('grp_finance'), 'Funds, then Finance');
  const all = w.entries();
  assert.equal(all.find(e => e.id === 'grp_funds').label, 'Fedha / Funds');
  assert.equal(all.find(e => e.id === 'grp_finance').label, 'Fedha / Finance');
  // every service is a tab of its own still: same id, flagged as a pane of ONE group, gated as before
  const nav = JSON.parse(JSON.stringify(vm.runInNewContext(NAV_SRC + '; NAV')));
  for (const s of SERVICES) {
    const n = nav.find(x => x.id === s);
    assert.ok(n, s + ' is still a NAV entry');
    assert.equal(n.pane, FUNDS.includes(s) ? 'grp_funds' : 'grp_finance', s + ' belongs to ONE group');
    assert.equal(n.div, 'mgmt', s + ' keeps its division: Roles & access still ticks it under HOPE Management');
    assert.ok(!n.hidden, s + ' is not hidden: Roles & access names its screen by the NAV label');
  }
  assert.deepEqual(nav.find(x => x.id === 'grp_funds').panes, FUNDS);
  assert.deepEqual(nav.find(x => x.id === 'grp_finance').panes, FINANCE);
});

test('EVERY ONE OF THE 4,096 COMBINATIONS OF SERVICES: a person sees an entry for a group exactly when they hold a service of it, and reaches each service they hold, and none they do not', () => {
  for (let mask = 0; mask < 1 << SERVICES.length; mask++) {
    const held = SERVICES.filter((_, i) => mask & (1 << i));
    const w = world(held);
    const es = w.entries();
    const idsOf = es.map(e => e.id);
    for (const s of SERVICES) assert.ok(!idsOf.includes(s), 'mask ' + mask + ': ' + s + ' drawn as an entry');
    for (const [gid, panes] of [['grp_funds', FUNDS], ['grp_finance', FINANCE]]) {
      const mine = panes.filter(p => held.includes(p));
      const e = es.find(x => x.id === gid);
      if (!mine.length) { assert.ok(!e, 'mask ' + mask + ': ' + gid + ' drawn for a person who holds none of its services'); continue; }
      assert.ok(e, 'mask ' + mask + ': ' + gid + ' missing for ' + mine.join(','));
      // one service held: the entry carries that service's own name (a person who holds only the advance request still sees "Advance request");
      // two or more: the group's name, and the bar below does the choosing
      assert.equal(e.label, mine.length === 1 ? labelOf(mine[0]) : labelOf(gid), 'mask ' + mask + ': the label of ' + gid);
      // a tap lands on a service the person holds: the first of theirs, or the one they had open last
      w.win.S.paneLast = {};
      assert.equal(w.win.paneLand_(gid), mine[0], 'mask ' + mask + ': ' + gid + ' lands on the first held service');
      for (const last of mine) { w.win.S.paneLast = { [gid]: last }; assert.equal(w.win.paneLand_(gid), last, 'mask ' + mask + ': the service last open is remembered'); }
      w.win.S.paneLast = { [gid]: panes.find(p => !held.includes(p)) || 'nothing' };
      assert.ok(mine.includes(w.win.paneLand_(gid)), 'mask ' + mask + ': a remembered service the person no longer holds is not landed on');
      // the bar: drawn only for two or more, one button for each service they hold, the current one marked, nobody else's
      for (const view of mine) {
        w.win.S.view = view;
        const bar = w.win.groupBar_();
        if (mine.length < 2) { assert.equal(bar, '', 'mask ' + mask + ': one service, no bar'); continue; }
        const goes = [...bar.matchAll(/onclick="go\('([a-z]+)'\)"/g)].map(m => m[1]);
        assert.deepEqual(goes, mine, 'mask ' + mask + ': the bar of ' + gid + ' has the held services, in the group\'s order');
        assert.equal([...bar.matchAll(/class="pill on"/g)].length, 1, 'mask ' + mask + ': exactly one button is the open one');
        assert.ok(new RegExp('class="pill on" onclick="go\\(\'' + view + '\'\\)"').test(bar), 'mask ' + mask + ': and it is ' + view);
      }
    }
    w.win.S.view = 'dashboard';
    assert.equal(w.win.groupBar_(), '', 'a screen that is no service of a group has no bar');
    assert.equal(w.win.paneLand_('dashboard'), 'dashboard', 'any other view is itself');
  }
});

test('A GROUP IS NEVER A GRANT: allowed() is true for Funds or Finance only through a service the role holds, and an admin holds both', () => {
  for (const s of SERVICES) {
    const w = world([s]);
    const inFunds = FUNDS.includes(s);
    assert.equal(w.win.allowed('grp_funds'), inFunds, s + ' opens Funds only if it is one of its services');
    assert.equal(w.win.allowed('grp_finance'), !inFunds, s + ' opens Finance only if it is one of its services');
  }
  const none = world(['dashboard']);
  assert.equal(none.win.allowed('grp_funds'), false); assert.equal(none.win.allowed('grp_finance'), false);
  const admin = world([], 'ADMIN');
  assert.equal(admin.win.allowed('grp_funds'), true); assert.equal(admin.win.allowed('grp_finance'), true);
});

test('A GROUP HAS NO TICK ON ROLES & ACCESS: the server knows the twelve services as tab words and neither group id, so nothing can be granted to a group', async () => {
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const { ADMIN_TABS, EXTRA_TABS, USER_TABS } = await import('../api/_lib/auth.js');
  for (const s of SERVICES) assert.ok(ADMIN_TABS.includes(s) || USER_TABS.includes(s), s + ' is still a tab word the server grants');
  for (const g of ['grp_funds', 'grp_finance']) {
    for (const [name, list] of [['ADMIN_TABS', ADMIN_TABS], ['EXTRA_TABS', EXTRA_TABS], ['USER_TABS', USER_TABS]]) assert.ok(!list.includes(g), g + ' is in ' + name + ': a group became a grant');
  }
});

test('A TAP ON THE MENU, AND A DEEP LINK TO A SERVICE: go() resolves a group to a service before anything else, and notes the service it landed on only after the build check', () => {
  const go = between(APP, 'function go(view, args){', 'S.view = view;');
  assert.match(go, /^function go\(view, args\)\{\s*\n\s*view = paneLand_\(view\);/, 'the first statement of go() resolves a group to one of its services');
  assert.ok(go.indexOf('buildApply_') > go.indexOf('paneLand_(view)'), 'the build check is told the SERVICE, so a reload lands on it');
  assert.ok(go.indexOf('S.paneLast') > go.indexOf('buildApply_'), 'and the last-open service is noted only when the screen really changes');
  // the menu lights the GROUP while one of its services is open (a group's button carries the group's own id), and the view itself for any other screen
  const goStart = APP.indexOf('function go(view, args){'), goEnd = APP.indexOf('\nfunction ', goStart + 20);
  assert.ok(APP.slice(goStart, goEnd).includes("b.classList.toggle('on', b.getAttribute('data-v')===(pg ? pg.id : view))"), 'the menu lights the group of the open service, else the view itself');
  // the menu button asks for the group's own id; a pill asks for the service's
  const w = world(['impappr', 'imprep'], 'USER');
  const e = w.entries().find(x => x.id === 'grp_finance');
  e.click();
  assert.deepEqual(w.went, ['grp_finance'], 'the menu button asks for the group id (go() lands it)');
  assert.ok(/onclick="go\('impappr'\)"/.test((() => { w.win.S.view = 'impappr'; return w.win.groupBar_(); })()), 'a button of the bar asks for the SERVICE\'s own id');
});

test('A SERVICE THAT IS LOADING, OR THAT COULD NOT LOAD, KEEPS ITS BAR: a person is never trapped on a screen that failed (the menu would land them on the same service again)', () => {
  const held = ['impappr', 'imprep', 'impchk'];
  const w = world(held);
  const view = { innerHTML: '' };
  const code = APP.slice(APP.indexOf('function loading(){'), APP.indexOf('function loading(){') + 100).split('\n')[0]
    + '\n' + between(APP, 'function failed(e){', 'function dashProbe_(){');
  const ctx = w.win;
  ctx.$ = sel => (sel === '#view' ? view : { set innerHTML(v) {} });
  ctx.window = { console: { error() {} } }; ctx.dashProbe_ = () => {};
  vm.runInContext(code, ctx);
  ctx.S.view = 'imprep';
  ctx.loading();
  assert.ok(view.innerHTML.startsWith('<div class="pills grpbar">') && view.innerHTML.includes('class="sk"'), 'while it loads: the bar, then the placeholder');
  assert.equal([...view.innerHTML.matchAll(/class="pill( on)?"/g)].length, 3, 'with every held service');
  ctx.failed(new Error('boom'));
  assert.ok(view.innerHTML.startsWith('<div class="pills grpbar">') && view.innerHTML.includes('Imeshindikana / Could not load.') && view.innerHTML.includes('boom'), 'when it failed: the bar, then the words');
  assert.ok(/class="pill on" onclick="go\('imprep'\)"/.test(view.innerHTML), 'the failed service is the open one, and the others are one tap away');
  ctx.S.view = 'dashboard';
  ctx.loading();
  assert.equal(view.innerHTML, '<div class="sk"></div>', 'a screen of no group is as it was');
});

test('ROLES & ACCESS STILL NAMES EACH SERVICE\'S SCREEN, WITH THE TAB IT IS IN: nothing a role could be ticked for was lost, and nothing was added', () => {
  const ctx = { NAV: vm.runInNewContext(NAV_SRC + '; NAV'), NAV_LOAN: [], isLoanTab_: () => false };
  vm.createContext(ctx);
  vm.runInContext(between(ADMIN_MOD, 'function tabScreens_(t){', 'function tabTick_'), ctx);
  const nameOf = t => ctx.tabScreens_(t).join(' / ');
  for (const t of FUNDS) assert.match(nameOf(t), /\[Fedha \/ Funds\]$/, t + ' says it is in Funds');
  for (const t of FINANCE) assert.match(nameOf(t), /\[Fedha \/ Finance\]$/, t + ' says it is in Finance');
  assert.equal(nameOf('advreq'), 'Omba advance / Advance request [Fedha / Funds]');
  assert.equal(nameOf('dashboard').includes('['), false, 'a screen that is in no group is named as it always was');
});

test('THE HELPER KNOWS WHERE THE SERVICES WENT: its card is sent to the holder of ANY of the twelve services and to nobody on the phone, says ONE tab each, states the same members as the menu, and the summary\'s note names the screen as the menu does', async () => {
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const K = await import('../api/_lib/claudian-cards.js');
  const { TAB_NOTES } = await import('../api/_lib/claudian-knowledge.js');
  const card = K.CARDS.find(c => c.id === 'hr-funds-finance-tabs');
  assert.ok(card, 'the card exists');
  assert.deepEqual([...card.tabs].sort(), [...SERVICES].sort(), 'it is for the holders of the twelve services, and of nothing else');
  assert.equal(card.where, 'web');
  assert.match(card.text, /ONE menu tab each/, 'it says each is one tab');
  // the card states the same members as the menu: each service is named by the words the card uses for it
  const WORDS = { advreq: 'advance request', impreq: 'imprest request', accom: 'accommodation', finsum: 'summary', advappr: 'advance and imprest approval', impappr: 'advance and imprest approval',
    advrep: 'the advance, imprest and accommodation reports', imprep: 'the advance, imprest and accommodation reports', accomrep: 'the advance, imprest and accommodation reports', impchk: 'imprest check', pointsrep: 'points report', bundle: 'bundle requests' };
  const nav = JSON.parse(JSON.stringify(vm.runInNewContext(NAV_SRC + '; NAV')));
  const say = id => [...new Set(nav.find(n => n.id === id).panes.map(p => WORDS[p]))].join(', ');
  assert.ok(card.text.includes('Funds: ' + say('grp_funds') + '. Finance: ' + say('grp_finance') + '.'), 'the card names the services of each tab as the menu holds them: ' + card.text);
  // sent to a holder of each service when they ask where it went; never to the phone
  for (const s of SERVICES) {
    const got = K.pickCards({ source: 'portal', allTabs: false, tabs: [s], leader: false }, 'tab ya advance imeenda wapi kwenye menu').map(c => c.id);
    assert.ok(got.includes('hr-funds-finance-tabs'), 'a holder of ' + s + ' is sent the card: ' + got.join(','));
  }
  assert.ok(!K.pickCards({ source: 'call', allTabs: false, tabs: [], leader: false }, 'tab ya advance imeenda wapi kwenye menu').some(c => c.id === 'hr-funds-finance-tabs'), 'a phone person is not sent a card about the portal\'s menu');
  assert.equal(TAB_NOTES.finsum[0], labelOf('finsum'), 'the screen note names the summary as the menu\'s own bar does');
});
