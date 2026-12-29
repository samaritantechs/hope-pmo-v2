/* THE PHONE'S RIPOTI AND THE CALL REPORTS TAB'S BY TEAM TABLE, AS THE PAGES DRAW THEM (handbook Part 186).

     "Even at "ripoti" in calls interface - no of calls should be no of dinstict customers someone talked too - then majaribio carry all
      portifolio dials."
     "at call reports tab, on Kwa timu / By team portfolio vs non-portfolio per team table replace the branch column with manager name"
                                                                                                              -- the owner, 1 Dec 2026

     "At ripoti tab in calls - having (just 2 columns, 3 rows needed not 4) with left and right widgets as: - 1. (majaribio ya portifolio AND simu
      /walioongea 2. % za portifolio AND then portifolio talk time ) 3. then nje ya portifolio AND its other talktime"
                                                                                                              -- the owner, 12 Dec 2026
     "Take these to the bottom (Wigo / Scope ... Simu = mteja uliyeongea naye ... Mstari "Usajili wa zamani" ...) and in the revolution text there
      is modification of ripoti widgets"                                                                      -- the owner, 13 Dec 2026 (Part 216)

   The figures are made on the server (test/call.test.mjs holds them through the real call door, on both roads); these hold the two pages to
   drawing THOSE figures and no others under the names the owner gave, and (since Part 216) RUN the phone page's own drawing code on a stand-in
   page: six widgets in three rows of two, what explains the screen under the table. tools/browser-checks/call-ripoti.mjs and portal-reached.mjs
   see the same in a real browser. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const CALL = read('public/call.html');
const REPORTS = read('public/mod/reports.js');
const CORE = read('api/_lib/call-core.js');
/** Code without its comments: what runs, not what a note says about the past. */
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');

const a = CALL.indexOf('function drawReports('), b = CALL.indexOf("$('#bootRetry').onclick");
const RIPOTI = bare(CALL.slice(a, b));

/* ---- THE DRAWING, RUN: the page's own drawReports and the helpers it calls, taken out of public/call.html and run on a stand-in page ---- */
const DASH = String.fromCharCode(0x2014);
const fnText = (src, name) => {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' is on the page');
  const j = src.indexOf('\n}\n', i);
  assert.ok(j > i, name + ' ends where a function ends');
  return src.slice(i, j + 2);
};
/** Draw Ripoti for one answer of the server (`d`) and hand back what the page wrote: the widgets line by line, and where each piece stands. */
function drawn(d, state = {}) {
  const i = CALL.indexOf('function $(s,r)'), j = CALL.indexOf('function isoToday('), k = CALL.indexOf('var CALL_CAT_LABEL_ ='), l = CALL.indexOf('/* ================= Ripoti -> JPG');
  assert.ok(i > 0 && j > i && k > j && l > k, 'the helpers Ripoti draws with are where they have been');
  const els = {}, el = sel => els[sel] || (els[sel] = { sel, innerHTML: '', classList: { add() {}, remove() {}, toggle() {} }, querySelectorAll: () => [], getAttribute: () => null });
  const sb = vm.createContext({ document: { querySelector: el, querySelectorAll: () => [] }, S: { repData: d, repFrom: '2026-12-12', repTo: '2026-12-13', repRole: '', repSort: null, ...state },
    renderReports() {}, ripotiJpg_() {}, console });
  vm.runInContext(CALL.slice(i, j) + '\n' + CALL.slice(k, l) + '\n' + fnText(CALL, 'drawReports'), sb, { filename: 'call.html (Ripoti)' });
  vm.runInContext('drawReports()', sb);
  const html = els['#body'].innerHTML;
  // a THIN widget: its name on one line and, under it, the figure with what it is a figure of beside it; the name holds both languages ("Swahili / English") and the page's
  // EN / SW switch shows one of them (handbook Part 345)
  const tiles = [...html.matchAll(/<div class="kpi rp(\d)"><div class="k-l">([^<]*)<\/div><div class="k-r"><span class="k-v">([^<]*)<\/span><span class="k-s">([^<]*)<\/span><\/div><\/div>/g)]
    .map(m => { const i = m[2].indexOf(' / '); return { row: Number(m[1]), sw: m[2].slice(0, i), en: m[2].slice(i + 3), v: m[3], s: m[4] }; });
  const at = s => html.indexOf(s);
  return { html, tiles, at, wired: Object.keys(els).filter(s => typeof els[s].onchange === 'function' || typeof els[s].onclick === 'function').sort() };
}
const TOTALS = { dials: 12, calls: 6, duration: 81, otherDuration: 60, portfolio: 5, nonPortfolio: 1, connected: 4, ratio: 5 / 6, pfCalls: 3, pfDials: 11 };
const OFFICER = { name: 'JUMA ISSA', team: 'KONGOWE', position: 'Officer', phone: '0712999999', dials: 12, calls: 6, duration: 81, otherDuration: 60, portfolio: 5, nonPortfolio: 1, connected: 4, ratio: 5 / 6,
  pfCalls: 3, pfDials: 11, pfExpected: 2, pfDefaulter: 1 };
const ANSWER = { totals: TOTALS, users: [OFFICER], byCategory: [{ category: 'EXPECTED', connected: 2, connectRatio: 2 / 3 }, { category: 'DEFAULTER', connected: 1, connectRatio: 0.5 }],
  debugScope: ['KONGOWE'], debugHomeTeam: 'KONGOWE', teamChoices: ['KONGOWE'], team: '', reachKnown: true, staffIdRule: true,
  rulePf: 'Simu = mteja uliyeongea naye zaidi ya sekunde 5 / A call = a customer you talked to for over 5 seconds' };
const NAMES = ['Majaribio ya portfolio', 'Simu (walioongea)', '% za portfolio', 'Muda wa portfolio', 'Nje ya portfolio', 'Muda wa nje'];

test('RIPOTI IS SIX WIDGETS IN THREE ROWS OF TWO, IN THE OWNER\'S ORDER (the page\'s own drawing, RUN): the portfolio\'s dials and the customers talked to, its share and its talk time, what went outside it and that talk time', () => {
  const r = drawn(ANSWER);
  assert.deepEqual(r.tiles, [
    { row: 1, sw: NAMES[0], en: 'Portfolio dials', v: '11', s: 'kwa namba 5' },
    { row: 1, sw: NAMES[1], en: 'Customers talked to', v: '3', s: '60% walipatikana' },
    { row: 2, sw: NAMES[2], en: 'Portfolio share', v: '83%', s: 'namba 5 kati ya 6' },
    { row: 2, sw: NAMES[3], en: 'Portfolio talk time', v: '1:21', s: '57% ya muda wote' },
    { row: 3, sw: NAMES[4], en: 'Outside the portfolio', v: '1', s: '17% ya namba zote' },
    { row: 3, sw: NAMES[5], en: 'Other talk time', v: '1:00', s: '43% ya muda wote' },
  ], 'six widgets, each a name, its English, a figure and what the figure is a figure of');
  assert.equal((r.html.match(/class="kpi /g) || []).length, 6, 'six and no seventh: the fourth row of the old screen (the portfolio numbers rung, Reached %) lives on in the small lines');
  // two columns: the grid they stand in is the page's two-column grid, so six widgets are three rows
  assert.match(CALL, /\n\.kpis\{display:grid;grid-template-columns:1fr 1fr;/, 'the widgets stand two to a row');
  assert.ok(r.html.includes('<div class="kpis rp" id="repTiles">'));
  // THIN ("Just thin widgets bro it's not the summary were concerned with that's why I narrowed it" -- the owner, 13 Dec 2026): a widget is TWO lines,
  // its name and, under it, the figure with its caption beside it; no line of it wraps (so the two figures of a row stand level), and it is small
  assert.match(CALL, /\n\.kpis\.rp \.kpi \.k-l\{font-size:9\.5px;[^}]*white-space:nowrap;overflow:hidden;text-overflow:ellipsis\}/);
  assert.match(CALL, /\n\.kpis\.rp \.kpi \.k-r\{display:flex;align-items:baseline;justify-content:space-between;gap:6px;white-space:nowrap;margin-top:1px\}/, 'the figure and what it is a figure of share ONE line');
  assert.match(CALL, /\n\.kpis\.rp \.kpi \.k-v\{font-size:16px;/, 'a figure of 16 px where the first form had 22');
  assert.ok(!/class="k-e"/.test(r.html) && !/\.k-e\{/.test(CALL), 'no line of its own for the second language: one label, shown in the language of the switch');
  assert.equal((r.html.match(/<div class="kpi rp\d"><div class="k-l">[^<]+ \/ [^<]+<\/div><div class="k-r"><span class="k-v">[^<]+<\/span><span class="k-s">[^<]*<\/span><\/div><\/div>/g) || []).length, 6, 'every widget is exactly two lines');
  // each row its own colour down the left edge
  assert.match(CALL, /\n\.kpis\.rp \.kpi\{padding:6px 9px 6px 9px;min-width:0;border-left:3px solid var\(--b500\)\}\n\.kpis\.rp \.kpi\.rp2\{border-left-color:var\(--ok\)\}\n\.kpis\.rp \.kpi\.rp3\{border-left-color:#D97706\}/);
  // the picture the JPG button makes keeps the three rows of two, and leaves the explaining lines (and the empty foot they stood in) out
  assert.ok(CALL.includes("+ '.jpgshot .kpis.rp{display:grid !important;grid-template-columns:repeat(2,max-content) !important;}'"), 'two to a row in the picture too');
  assert.ok(CALL.includes("['.rangebar', 'button', '.hint', '.rpfoot'].forEach(function(sel){"), 'the picture drops the pickers, the buttons, every hint and the foot');
  // the officers' table and the two list chips are as they were (handbook Part 186)
  assert.ok(r.html.includes('<td class="r">3<div style="color:var(--soft);font-size:10px">11 maj.</div></td>'), 'Simu with the portfolio dials under it');
  assert.ok(r.html.includes('<td class="r" style="color:var(--ok)">2</td><td class="r">1</td>'), 'COL and REC are the customers talked to by list');
  assert.ok(r.html.includes('<span>Expected</span>: 2 ' + String.fromCharCode(0xB7) + ' 67% walipatikana') && r.html.includes('<span>Defaulter</span>: 1 ' + String.fromCharCode(0xB7) + ' 50% walipatikana'), 'the two list chips');
  assert.deepEqual(r.wired, ['#repFrom', '#repJpg', '#repRole', '#repTeam', '#repTo', '#repZone'], 'the pickers and the picture button are wired as before');
});

test('WHAT EXPLAINS THE SCREEN STANDS UNDER THE TABLE ("Take these to the bottom" -- the owner, 13 Dec 2026); only what says a figure is NOT known, or that something is still to be done, stands above the widgets', () => {
  const full = drawn({ ...ANSWER, namesNote: 'Mstari "Usajili wa zamani" ni simu zilizopigwa chini ya usajili usio na Staff ID / The "Old registrations" line is calls made under registrations with no staff ID' });
  const tiles = full.at('id="repTiles"'), table = full.at('<table class="otable"'), endTable = full.at('</tbody></table>'), foot = full.at('<div class="rpfoot">');
  assert.ok(tiles > 0 && table > tiles && endTable > table && foot > endTable, 'the pickers, the widgets, the table, then the foot');
  assert.ok(full.at('id="repScope"') > foot && full.at('id="repRule"') > full.at('id="repScope"') && full.at('id="repNames"') > full.at('id="repRule"'), 'in the foot: the scope, the sentence that says what a call is, then who is on the list');
  assert.ok(!/class="hint"/.test(full.html.slice(0, tiles)), 'and nothing but the pickers stands above the widgets while the figures are known');
  assert.ok(full.html.endsWith('</div></div>') && full.html.indexOf('</div>', full.at('id="repNames"')) > 0, 'the foot closes the report');
  assert.ok(full.html.includes('Wigo / Scope: KONGOWE ' + String.fromCharCode(0xB7) + ' Timu yako / Your team: KONGOWE'));
  // no rule sent, no note sent: the foot is the scope alone, never an empty line for what the server did not say
  const bare2 = drawn({ ...ANSWER, rulePf: '', rule: '' });
  assert.ok(bare2.at('id="repRule"') < 0 && bare2.at('id="repNames"') < 0 && bare2.at('id="repScope"') > bare2.at('<div class="rpfoot">'));
  // NOT KNOWN stands above: the red line of a database behind the counting rule, and the period that reaches past what the call log keeps
  const red = drawn({ ...ANSWER, ruleNotePf: 'Simu: endesha db/RUN-ME-088', prunedNote: 'Kumbukumbu za simu huhifadhiwa wiki mbili' });
  const t2 = red.at('id="repTiles"');
  assert.ok(red.at('Simu: endesha db/RUN-ME-088') > 0 && red.at('Simu: endesha db/RUN-ME-088') < t2 && red.at('Kumbukumbu za simu') < t2, 'both red lines stand above the widgets');
  assert.equal((red.html.slice(0, t2).match(/color:var\(--bad\)/g) || []).length, 2);
  // SOMETHING STILL TO DO stands above: while the staff-ID rule is not on, the names note names the file to run, and it is not among the explanations
  const todo = drawn({ ...ANSWER, staffIdRule: false, namesNote: 'Majina ya HR: endesha db/RUN-ME-102 / HR names: run db/RUN-ME-102' });
  assert.ok(todo.at('id="repNames"') > 0 && todo.at('id="repNames"') < todo.at('id="repTiles"'), 'above the widgets');
  assert.ok(todo.html.slice(todo.at('<div class="rpfoot">')).indexOf('repNames') < 0, 'and not in the foot');
  // and so does the line that says the officers' average is not installed (handbook Part 216): amber, above the widgets, once, never in the foot
  const stars = drawn({ ...ANSWER, starsNote: 'Nyota za maafisa hazionekani bado (db/RUN-ME-103) / Officers have no stars yet (db/RUN-ME-103)' });
  assert.ok(stars.at('id="repStars"') > 0 && stars.at('id="repStars"') < stars.at('id="repTiles"'), 'above the widgets');
  assert.equal(stars.html.split('Nyota za maafisa hazionekani bado').length - 1, 1, 'said once');
  assert.match(stars.html, /<div class="hint" id="repStars" style="color:var\(--warn\);[^"]*">Nyota za maafisa/, 'in the amber of something still to do, not the red of a figure that is wrong');
  assert.ok(stars.html.slice(stars.at('<div class="rpfoot">')).indexOf('repStars') < 0);
  assert.ok(full.at('id="repStars"') < 0, 'and nothing is drawn where the server said nothing');
  // everything the server said is drawn as TEXT
  const evil = '<img src=x onerror=alert(1)>';
  const x = drawn({ ...ANSWER, debugHomeTeam: evil, debugScope: [evil], rulePf: evil, namesNote: evil, ruleNotePf: evil, prunedNote: evil, starsNote: evil });
  assert.ok(!x.html.includes('<img') && x.html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'never as markup');
});

test('A FIGURE NOBODY KNOWS IS A DASH WITH NOTHING UNDER IT, AND A DAY WITH NO CALLS PRINTS NO PERCENTAGE OF NOTHING: never a nought that reads as a result, never NaN', () => {
  // the database behind the rule: the customers talked to are not known; the dials still are
  const unknown = drawn({ ...ANSWER, totals: { ...TOTALS, pfCalls: null, connected: null }, reachKnown: false, users: [{ ...OFFICER, pfCalls: null, pfExpected: null, pfDefaulter: null }],
    byCategory: [{ category: 'EXPECTED', connected: null, connectRatio: null }] });
  assert.deepEqual(unknown.tiles[1], { row: 1, sw: NAMES[1], en: 'Customers talked to', v: DASH, s: '' }, 'Simu is a dash and Reached is not printed');
  assert.deepEqual(unknown.tiles[0], { row: 1, sw: NAMES[0], en: 'Portfolio dials', v: '11', s: 'kwa namba 5' }, 'the dials are still shown');
  assert.ok(unknown.html.includes('<td class="r">' + DASH + '<div style="color:var(--soft);font-size:10px">11 maj.</div></td>') && unknown.html.includes('<span>Expected</span>: ' + DASH + '</span>'), 'and a dash in the cells and on the chip');
  // nothing was rung in the period
  const none = drawn({ ...ANSWER, totals: { dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0, ratio: 0, pfCalls: 0, pfDials: 0 }, users: [], byCategory: [] });
  assert.deepEqual(none.tiles.map(t => [t.v, t.s]), [['0', 'kwa namba 0'], ['0', ''], [DASH, ''], ['0:00', ''], ['0', ''], ['0:00', '']], 'noughts for what was counted, a dash for a share of nothing, and no percentage under any of them');
  assert.ok(!/NaN|Infinity|undefined/.test(none.html + unknown.html));
  // one role chosen: the six widgets are that role's own, added up on the phone from the rows the server sent, and stay "not known" where the server said so
  const users = [OFFICER, { ...OFFICER, name: 'ASHA JUMA', position: 'Manager', dials: 40, calls: 20, duration: 900, otherDuration: 0, portfolio: 20, nonPortfolio: 0, pfCalls: 15, pfDials: 40 }];
  const role = drawn({ ...ANSWER, totals: { ...TOTALS, pfDials: 51, pfCalls: 18 }, users }, { repRole: 'OFFICER' });
  assert.deepEqual(role.tiles.map(t => t.v), ['11', '3', '83%', '1:21', '1', '1:00'], 'the officers alone');
  const roleUnknown = drawn({ ...ANSWER, reachKnown: false, users }, { repRole: 'OFFICER' });
  assert.deepEqual([roleUnknown.tiles[1].v, roleUnknown.tiles[1].s], [DASH, '']);
});

test('A GMO\'S LINE SHOWS THEIR ZONE WHERE A TEAM STOOD (the page\'s own drawing, RUN): the zone the server sent, every other line its team', () => {
  const r = drawn({ ...ANSWER, users: [OFFICER, { ...OFFICER, name: 'GMO ONE', position: 'GMO', team: 'KONGOWE', zone: 'DAR CENTER' }] });
  assert.ok(r.html.includes('<td>GMO ONE<div style="color:var(--soft);font-size:10.5px">DAR CENTER<br>GMO</div></td>'), 'name, zone, role');
  assert.ok(r.html.includes('<td>' + OFFICER.name + '<div style="color:var(--soft);font-size:10.5px">KONGOWE<br>Officer</div></td>'), 'an officer keeps the team');
});

test('RIPOTI DRAWS THE CUSTOMERS TALKED TO AS SIMU AND THE PORTFOLIO DIALS AS MAJARIBIO: in the widgets and in every officer\'s row, never the dials of every kind or the numbers reached of every kind', () => {
  assert.ok(a > 0 && b > a && RIPOTI.length > 4000, 'the Ripoti drawing code is found');
  // the widgets (handbook Part 216): Majaribio first, then Simu, as the owner listed them
  assert.ok(RIPOTI.includes("tile_(1, 'Majaribio ya portfolio / Portfolio dials', money(t.pfDials || 0), 'kwa namba ' + money(t.portfolio))"), 'the first widget is every portfolio dial, with the numbers they went to under it');
  assert.ok(RIPOTI.includes("tile_(1, 'Simu (walioongea) / Customers talked to', known_(t.pfCalls), reachedSub)"), 'the second is the customers talked to, with Reached under it');
  assert.ok(RIPOTI.indexOf("'Majaribio ya portfolio / Portfolio dials'") < RIPOTI.indexOf("'Simu (walioongea) / Customers talked to'"), 'in that order');
  assert.ok(!/money\(t\.calls\)|money\(t\.dials\)|money\(t\.connected\)/.test(RIPOTI), 'no widget prints the dials of every kind or the numbers reached of every kind');
  assert.equal((RIPOTI.match(/numsAll/g) || []).length, 6, 'the numbers rung of every kind appear only as what the portfolio\'s share and the outside share are shares OF (named once, used for those two widgets)');
  assert.ok(RIPOTI.includes("var reachedSub = (t.pfCalls == null || !t.portfolio) ? '' : pct(t.pfCalls / t.portfolio) + ' walipatikana';"), 'Reached is the customers talked to out of the portfolio numbers rung, and nothing where that is not known or nothing was rung');
  assert.ok(!/Namba za portfolio|Walipatikana \/ Reached %|Muda mwingine \/ Other talk/.test(RIPOTI), 'the old fourth row and the old names are gone');
  // the officers' rows
  assert.ok(RIPOTI.includes("'<td class=\"r\">' + known_(u.pfCalls) + '<div style=\"color:var(--soft);font-size:10px\">' + money(u.pfDials || 0) + ' maj.</div></td>'"), 'Simu with the portfolio dials under it');
  assert.ok(RIPOTI.includes("known_(u.pfExpected) + '</td><td class=\"r\">' + known_(u.pfDefaulter) + '</td>'"), 'COL and REC are the customers talked to by list');
  assert.ok(!/money\(u\.calls\)|money\(u\.dials\)|money\(u\.expected\)|money\(u\.defaulter\)/.test(RIPOTI), 'no cell prints the old counts');
  // the two list chips under the widgets count the same thing: the customers talked to on that list, never the numbers rung
  assert.ok(RIPOTI.includes("esc(CALL_CAT_LABEL_[c.category] || c.category) + '</span>: ' + known_(c.connected)"), 'a list chip is the customers talked to on that list');
  assert.ok(!/money\(c\.calls\)|money\(c\.dials\)/.test(RIPOTI), 'no chip prints the numbers rung or the dials');
  // a figure the server does not know is a dash, never a nought
  assert.ok(RIPOTI.includes("var known_ = function(v){ return v == null ? '\\u2014' : money(v); };"));
  assert.ok(RIPOTI.includes('if (d.reachKnown === false) { t.connected = null; t.pfCalls = null; }'), 'a role\'s own total stays not known too');
  assert.ok(RIPOTI.includes('a.pfCalls += u.pfCalls || 0; a.pfDials += u.pfDials || 0;'), 'a role\'s total is added up from the same two figures');
  // the headers sort by what they show
  assert.ok(RIPOTI.includes("repTh_('name', 'Afisa') + repTh_('pfCalls', 'Simu', 'r') + repTh_('duration', 'Muda', 'r')"));
  assert.ok(RIPOTI.includes("repTh_('pfExpected', 'COL', 'r') + repTh_('pfDefaulter', 'REC', 'r')"));
  assert.ok(bare(CALL).includes('var REP_SORT_KEYS_ = { name:1, pfCalls:0, duration:0, pfExpected:0, pfDefaulter:0, nonPortfolio:0, ratio:0 };'), 'and the sort knows those keys as numbers');
  // the rule in words is the server's, the phone's own where it sends one
  assert.ok(RIPOTI.includes("esc(d.rulePf || d.rule)") && RIPOTI.includes("esc(d.ruleNotePf || d.ruleNote)"));
});

test('THE SERVER SAYS THE RULE THE PHONE COUNTS BY, AND MAKES THE TWO FIGURES IN ONE PLACE', async () => {
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const m = await import('../api/_lib/call-core.js');
  const known = m.callRulePfTxt({ known: true, min: 5 }), unknown = m.callRulePfTxt({ known: false, min: null });
  assert.ok(known.includes('Simu = mteja uliyeongea naye zaidi ya sekunde 5') && known.includes('A call = a customer you talked to for over 5 seconds'), known);
  assert.ok(known.includes('mara moja kwa siku') && known.includes('once a day'), 'a customer counts once a day');
  assert.ok(known.includes('Majaribio = kila upigaji kwa namba za portfolio') && known.includes('Dials = every dial to a portfolio number'), 'and the dials are the portfolio dials');
  assert.ok(known.includes('"Ana namba nyingine"'), 'the three kinds of portfolio number are named');
  assert.ok(!/sekunde|seconds/.test(unknown) && unknown.includes('Simu = mteja uliyeongea naye (namba ya portfolio'), 'no minimum is said where nobody counted by one: ' + unknown);
  assert.ok(known.length <= 450, 'short enough for a phone (' + known.length + ' characters; it is 421 as written): it stands under the table of officers on a phone, so it is not allowed to grow');
  assert.ok(m.PF_CALLS_NOTE.includes('db/RUN-ME-088') && m.PF_CALLS_NOTE.includes('Simu') && m.PF_CALLS_NOTE.includes('Calls'));
  assert.notEqual(m.callRuleTxt({ known: true, min: 5 }), known, 'the sentence of the screens that count numbers rung is another sentence, still sent');
  // one definition: the report asks callPortfolioFigures, and nothing in it counts a portfolio dial or a spoken-to number by itself
  const core = bare(CORE), rep = core.slice(core.indexOf('async function reportCore('), core.indexOf('async function report(db, [dev'));
  assert.ok(rep.includes('const pfig = callPortfolioFigures([g]);'));
  assert.ok(!/pfCalls \+= (?!pfig\.pfCalls)|pfDials \+= (?!pfig\.pfDials)/.test(rep), 'every addition to the two figures is what callPortfolioFigures said for that row');
  assert.ok(rep.includes("if (cat === 'EXPECTED') u.pfExpected += pfig.pfCalls; else if (cat === 'DEFAULTER') u.pfDefaulter += pfig.pfCalls;"), 'COL and REC are that same figure, by list');
  assert.ok(rep.includes('pfCalls: reachedOr(u.pfCalls), pfDials: u.pfDials, pfExpected: reachedOr(u.pfExpected), pfDefaulter: reachedOr(u.pfDefaulter)'), 'null, never a nought, where what was reached is not known; a dial is always known');
  assert.ok(rep.includes('totals: { ...totals, connected: reachedOr(totals.connected), pfCalls: reachedOr(totals.pfCalls) }'));
});

test('CALL REPORTS, BY TEAM: the table draws the team\'s manager where it drew the branch, the server reads the manager through the one reading of a role cell, and no read is added', () => {
  const src = bare(REPORTS);
  const i = src.indexOf("board('clTeam','Kwa timu / By team', 'customers talked to and portfolio dials; Portfolio and Non-portfolio are numbers rung', teamRows,");
  assert.ok(i > 0, 'the By team board is found');
  const board = src.slice(i, i + 700);
  assert.ok(board.includes("[col('manager','Manager'), col('team','Team'), col('calls','Calls','num'), col('dials','Majaribio','num'), col('duration','Talk time','dur'),"), 'the manager stands first, where the branch stood: ' + board.slice(0, 260));
  assert.ok(src.includes("var teamRows = (d.teams||[]).map(function(x){ return Object.assign({}, x, { calls: x.pfCalls, dials: x.pfDials }); });"), 'Calls and Majaribio are Ripoti\'s own two figures (23 Dec 2026)');
  assert.ok(!board.includes("col('branch'"), 'and the branch is not drawn in this table any more');
  const core = bare(CORE);
  assert.ok(core.includes("import { leaderCell } from './parse.js';"), 'a role cell is read by the one definition of who it names');
  // Narrowed 14 Dec 2026: call-core.js now carries ONE zone.js import of its own, teamsZoned --
  // a pure fold of data register() already holds, never a read of its own (test/zone.test.mjs
  // pins that). A bare /zone\.js/ test cannot tell that apart from the genuinely expensive,
  // per-sign-in zoneOfSignIn this line was written against; forbid that one by name instead.
  assert.ok(!/zoneOfSignIn/.test(core), 'and never from the file that reads the sign-in zone, which the call app does not import');
  assert.ok(core.includes('const teamManager = new Map(teamRows.map(t => [K(t.team), leaderCell(t.manager) || null]));'), 'from the teams the report already read');
  assert.ok(core.includes('manager: teamManager.get(K(t.team)) || null,'), 'each team\'s line carries it');
  assert.ok(core.includes('branch: teamBranch.get(K(t.team)) || null, manager:'), 'beside the branch, which is still sent');
  const rep = core.slice(core.indexOf('async function reportCore('), core.indexOf('async function report(db, [dev'));
  assert.equal((rep.match(/readTeamsAll\(db\)/g) || []).length, 1, 'the teams are read once, as before');
});

test('THE HELPER IS TOLD THE SAME (the standing order of 1 Dec: a change staff see teaches Claudian-PMO in the same commit): the card, the glossary and the two ready answers say what Ripoti counts', async () => {
  const cards = read('api/_lib/claudian-cards-data.js');
  const card = cards.slice(cards.indexOf('id: "calls-count-and-reached"'), cards.indexOf('id: "calls-search-book"'));
  assert.ok(card.includes("On the phone's Report, the web's Call Reports and the Legal calls slide a call is a customer talked to: a portfolio number spoken to longer than the minimum seconds"), 'the knowledge card');
  assert.ok(card.includes('Majaribio are all dials to portfolio numbers') && card.includes('Reached % is calls over portfolio numbers rung'));
  assert.ok(!card.includes('counts every number rung once a day'), 'the web tab is no longer told apart: it counts the same (23 Dec 2026)');
  const glossary = read('api/_lib/claudian-knowledge.js');
  assert.ok(glossary.includes("A CALL on the phone\\'s Report, on Call Reports and on the calls slides is a CUSTOMER TALKED TO: a portfolio number spoken to longer than the minimum seconds, once a day; Majaribio are all portfolio dials."), 'the glossary the model reads');
  assert.ok(glossary.includes('out of numbers rung (there: of portfolio numbers).'));
  // the glossary rides in the front of EVERY question: what was added for this is short (the card carries the detail), and the front keeps room under its ceiling
  const know = await import('../api/_lib/claudian-knowledge.js');
  // 2,900 when Ripoti's lines went in (#868: about 240 characters for them, no more). 3,450 since Part 187 (1 Dec): the owner asked the helper to know HOPE's loan sizes and the two marks beside a customer's
  // name (about 500 characters more, in the same cached front; the front's own ceiling is held in test/claudian.test.mjs). Ripoti's two lines are still pinned whole above.
  // 4,100 since Part 200 (3 Dec): one line on how a loan is made and what the assessment is (about 600 characters: an officer asked what "assesment" means and was refused four times).
  // 4,100 until Part 201 (3 Dec): one line about the SMS button on the customer's sheet (about 290 characters).
  // 4,900 since Part 350 (29 Dec): the owner asked for the helper to know what staff ask ("Yes make it all updated and capable of everything"): count one, laza and the cycle letters,
  // and OPM (about 500 characters, in the same cached front; the front's own ceiling is held in test/claudian.test.mjs).
  assert.ok(know.GLOSSARY.length <= 4900, 'the glossary stays short, it rides in the front of every question: ' + know.GLOSSARY.length);
  const faq = read('api/_lib/claudian-faq.js');
  const leader = faq.slice(faq.indexOf("id: 'call-report'"), faq.indexOf('// ---- the portal, by screen ----'));
  assert.ok(leader.includes('Simu (wateja alioongea nao: namba za portfolio alizoongea nazo zaidi ya sekunde {minSecs}, mara moja kwa siku)') && leader.includes('Majaribio chini yake (kila upigaji kwa namba za portfolio)'), 'the leader\'s ready answer, Swahili');
  assert.ok(leader.includes('Calls (customers talked to: portfolio numbers spoken to for longer than {minSecs} seconds, once a day), Majaribio under it (every dial to a portfolio number)') && leader.includes('Reached % is Calls out of the portfolio numbers rung.'), 'and English');
  const reached = faq.slice(faq.indexOf("id: 'reached'"), faq.indexOf("id: 'percentages'"));
  assert.ok(reached.includes('Kwenye Ripoti ya HOPE Calls, Call Reports na slaidi za simu inahesabiwa kwa namba za portfolio pekee') && reached.includes('On the Report of HOPE Calls, on Call Reports and on the calls slides it is counted on portfolio numbers only: the customers you talked to out of the portfolio numbers you rang.'));
  const data = bare(read('api/_lib/claudian-data.js'));
  assert.ok(data.includes("today customers talked to ' + talked(ofDay('pfCalls')) + ', portfolio dials ' + said(ofDay('pfDials'))"), 'the helper\'s own-calls line reads the report\'s own two figures');
  assert.ok(data.includes("const talked = v => (rk ? said(v) : 'not known');"), 'and never says a figure the report says is not known');
});

/* ---------------- RED ROLES (the owner, 22 Dec 2026; handbook Part 270; api/_lib/role-reach.js decides, the page only draws) ---------------- */
const RED = { ...OFFICER, name: 'ASHA JUMA', pfCalls: 1, reachLow: true };
const REDM = { ...OFFICER, name: 'MENEJA M', position: 'Manager', pfCalls: 4, reachLow: true };
const FINE = { ...OFFICER, name: 'ZAWADI OK', pfCalls: 9 };
const AVGS = [{ role: 'Officer', n: 6, avg: 5.3 }, { role: 'Manager', n: 2, avg: 6 }, { role: 'GMO', n: 3, avg: 7.5 }];
const RA = { ...ANSWER, users: [RED, REDM, FINE], roleAvg: AVGS };
const redCount = html => (html.match(/class="rolelow"/g) || []).length;
const cellOf = (html, name) => { const i = html.indexOf('<td>' + name + '<div'); assert.ok(i > 0, name + ' has a row'); return html.slice(i, html.indexOf('</td>', i)); };

test('A ROLE IS RED WHEN THE SERVER SAYS THE PERSON IS BELOW THEIR ROLE\'S AVERAGE, AND ONLY THEN: the page marks what it is told and works nothing out (the page\'s own drawing, RUN)', () => {
  const r = drawn(RA);
  assert.equal(redCount(r.html), 2, 'the two the server marked, not the third');
  assert.match(cellOf(r.html, 'ASHA JUMA'), /KONGOWE<br><span class="rolelow" style="color:var\(--bad\);font-weight:700" title="[^"]+">Officer<\/span>/, 'the ROLE under the name is the red thing, not the name or the figure');
  assert.match(cellOf(r.html, 'MENEJA M'), /<span class="rolelow"[^>]*>Manager<\/span>/);
  assert.ok(!/rolelow/.test(cellOf(r.html, 'ZAWADI OK')) && /KONGOWE<br>Officer<\/div>/.test(cellOf(r.html, 'ZAWADI OK')), 'a person the server did not mark reads as before');
  // the page works NOTHING out: a line that is far below the average but unmarked stays plain, and a marked one stays red whatever its figure says
  const dumb = drawn({ ...ANSWER, users: [{ ...OFFICER, name: 'CHINI SANA', pfCalls: 0 }, { ...OFFICER, name: 'JUU SANA', pfCalls: 99, reachLow: true }], roleAvg: AVGS });
  assert.ok(!/rolelow/.test(cellOf(dumb.html, 'CHINI SANA')) && /rolelow/.test(cellOf(dumb.html, 'JUU SANA')), 'the mark is the server\'s alone');
  // no mark and no averages (an older server, or a database behind the counting rule): the screen is exactly what it was
  const none = drawn(ANSWER);
  assert.ok(none.at('rolelow') < 0 && none.at('repRoleRule') < 0 && none.at('repRoleAvg') < 0 && none.at('repRoleNote') < 0, 'nothing is drawn where the server said nothing');
  // the colour is the page\'s own red (the one the arrears use), the title says what red means in both languages, and nothing else is changed by it
  assert.match(CALL, /var ROLE_LOW_TITLE_ = 'Simu chini ya wastani wa cheo hiki \/ Fewer customers talked to than the average of this role';/);
  assert.deepEqual(r.wired, ['#repFrom', '#repJpg', '#repRole', '#repTeam', '#repTo', '#repZone'], 'the same pickers are wired');
  // a role's name is drawn as TEXT, red or not
  const evil = '<img src=x onerror=alert(1)>';
  const x = drawn({ ...ANSWER, users: [{ ...OFFICER, name: 'A', position: evil, reachLow: true }, { ...OFFICER, name: 'B', phone: '0712999998', position: evil }], roleAvg: [{ role: evil, n: 2, avg: 3 }] });
  assert.ok(!x.html.includes('<img') && x.html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'never as markup');
});

test('WHAT RED MEANS, AND THE AVERAGES, STAND UNDER THE TABLE IN THE FOOT, AFTER WHO IS ON THE LIST, FOR THE ROLES IN VIEW ONLY; WHAT COULD NOT BE HAD STANDS ABOVE, ONCE, IN AMBER', () => {
  const r = drawn(RA);
  const foot = r.at('<div class="rpfoot">');
  assert.ok(foot > 0 && r.at('id="repScope"') > foot && r.at('id="repRule"') > r.at('id="repScope"') && r.at('id="repNames"') > r.at('id="repRule"') ||
            r.at('id="repScope"') > foot && r.at('id="repRule"') > r.at('id="repScope"'), 'the scope, then the sentence that says what a call is');
  const order = ['id="repScope"', 'id="repRule"', 'id="repRoleRule"', 'id="repRoleAvg"'].map(k => r.at(k));
  assert.ok(order[0] > foot && order[1] > order[0] && order[2] > order[1] && order[3] > order[2], 'in the foot: the scope, what a call is, what red means, the averages: ' + order.join(','));
  const withNames = drawn({ ...RA, namesNote: 'Mstari "Usajili wa zamani" ni simu zilizopigwa chini ya usajili / The line is calls made under registrations' });
  assert.ok(withNames.at('id="repNames"') > withNames.at('id="repRule"') && withNames.at('id="repRoleRule"') > withNames.at('id="repNames"'), 'who is on the list stands before what red means: red is the last explanation');
  assert.match(r.html, /<div class="hint" id="repRoleRule" style="color:var\(--soft\)">Cheo chekundu = Simu/, 'the sentence is a hint like the others');
  assert.ok(r.html.includes('A red role = fewer customers talked to (Calls) than the average of that role across the whole company, over the same days; the average is of those who rang at least one portfolio number, and a role with fewer than two of them is not measured.'));
  // the averages: the roles in view only, each with how many people it is made of; the GMO role has an average but nobody of it is on this list
  assert.ok(r.html.includes('Wastani wa vyeo (idadi ya watu) / Role averages (people): Officer 5.3 (6) \u00B7 Manager 6 (2)'), 'the officers and the managers, as the server counted them');
  assert.ok(!/GMO 7\.5/.test(r.html), 'no average of a role nobody of whom is in the list');
  // a role picked in the dropdown narrows the rows and the averages with them
  const mgr = drawn(RA, { repRole: 'MANAGER' });
  assert.equal(redCount(mgr.html), 1, 'one manager, red'); assert.ok(mgr.html.includes('Manager 6 (2)') && !/Officer 5\.3/.test(mgr.html.slice(mgr.at('id="repRoleAvg"'))), 'the managers\' average alone');
  // nobody is red and there are averages: the foot still says what a red role would mean, never a line about nobody
  const calm = drawn({ ...RA, users: [FINE] });
  assert.ok(calm.at('id="repRoleRule"') > 0 && calm.at('id="repRoleAvg"') > calm.at('id="repRoleRule"') && redCount(calm.html) === 0);
  // an answer with no average of a role in view (every role alone or at nought callers): no foot line at all
  const lone = drawn({ ...RA, roleAvg: [{ role: 'GMO', n: 3, avg: 7.5 }] });
  assert.ok(lone.at('repRoleRule') < 0 && lone.at('repRoleAvg') < 0, 'the foot says nothing of averages that are not on this list');
  // NOT KNOWN stands above the widgets, in amber, once, never in the foot; nothing is red for it
  const note = drawn({ ...ANSWER, users: [FINE], roleNote: 'Wastani wa vyeo haukupatikana kwa wakati / The role averages could not be had in time' });
  assert.ok(note.at('id="repRoleNote"') > 0 && note.at('id="repRoleNote"') < note.at('id="repTiles"'), 'above the widgets');
  assert.equal(note.html.split('Wastani wa vyeo haukupatikana').length - 1, 1, 'said once');
  assert.match(note.html, /<div class="hint" id="repRoleNote" style="color:var\(--warn\);[^"]*">Wastani wa vyeo/, 'amber: something that could not be had, not a figure that is wrong');
  assert.ok(note.html.slice(note.at('<div class="rpfoot">')).indexOf('repRoleNote') < 0 && redCount(note.html) === 0);
  const evil = '<img src=x onerror=alert(1)>';
  const x = drawn({ ...ANSWER, users: [FINE], roleNote: evil });
  assert.ok(!x.html.includes('<img') && x.html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'the server\'s words are drawn as text');
});

test('WHICH ROLES A LEADER IS GIVEN IS SAID IN THE FOOT, ONCE, AFTER WHAT A CALL IS AND BEFORE WHO IS ON THE LIST, DRAWN AS TEXT, AND NEVER WHEN THE SERVER SENT NOTHING (handbook Part 272)', () => {
  const note = 'Kwenye Ripoti unaona wewe mwenyewe na vyeo hivi tu: Officer. Kikomo hiki kinawekwa kwenye Settings na msimamizi. / On the Report screen you see yourself and these roles only: Officer. The limit is set in Settings by an administrator.';
  const r = drawn({ ...RA, viewNote: note, namesNote: 'Mstari "Usajili wa zamani" ni simu zilizopigwa chini ya usajili / The line is calls made under registrations' });
  const foot = r.at('<div class="rpfoot">');
  assert.ok(foot > 0 && r.at('id="repScope"') > foot && r.at('id="repRule"') > r.at('id="repScope"') && r.at('id="repView"') > r.at('id="repRule"')
    && r.at('id="repNames"') > r.at('id="repView"') && r.at('id="repRoleRule"') > r.at('id="repNames"'), 'the scope, what a call is, the roles you are given, who is on the list, and last what red means');
  assert.match(r.html, /<div class="hint" id="repView" style="color:var\(--soft\)">Kwenye Ripoti unaona wewe mwenyewe na vyeo hivi tu: Officer\./, 'a hint like the others');
  assert.equal(r.html.split('id="repView"').length - 1, 1, 'said once');
  assert.ok(r.html.includes('On the Report screen you see yourself and these roles only: Officer.'), 'both languages, as the server wrote them');
  // where the server sent no note nothing is drawn: a leader with no limit is told nothing of one
  assert.ok(drawn(RA).at('id="repView"') < 0 && drawn(RA).at('On the Report screen you see') < 0);
  assert.ok(drawn({ ...RA, viewNote: '' }).at('id="repView"') < 0, 'an empty note draws nothing');
  // the server's words are drawn as text
  const evil = '<img src=x onerror=alert(1)>';
  const x = drawn({ ...RA, viewNote: evil });
  assert.ok(!x.html.includes('<img') && x.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  // the page decides nothing: it holds no list of levels and no rule, only the note it was sent
  assert.ok(!/RIPOTI_VISIBILITY|allowOf|viewRulesOf/.test(RIPOTI), 'the page knows nothing of the rule');
});

test('THE PICTURE SAYS WHAT RED MEANS ITSELF: the WhatsApp group has no foot to read, so one line (and the averages of the roles in it) goes under the caption, only when somebody in it is red', () => {
  const i = CALL.indexOf('function $(s,r)'), j = CALL.indexOf('function isoToday('), k = CALL.indexOf('var CALL_CAT_LABEL_ ='), l = CALL.indexOf('/* ================= Ripoti -> JPG');
  const sb = vm.createContext({ console }); vm.runInContext(CALL.slice(i, j) + '\n' + CALL.slice(k, l), sb, { filename: 'call.html (Ripoti helpers)' });
  const line = (d, users) => vm.runInContext('roleJpgLine_(' + JSON.stringify(d) + ', ' + JSON.stringify(users) + ')', sb);
  assert.equal(line({ roleAvg: AVGS }, [FINE]), '', 'nobody red: no line');
  assert.equal(line({}, [RED]), 'Cheo chekundu = Simu chini ya wastani wa cheo hicho / Red role = fewer customers talked to than the average of that role', 'red but no averages sent: the meaning alone');
  assert.equal(line({ roleAvg: AVGS }, [RED, REDM, FINE]), 'Cheo chekundu = Simu chini ya wastani wa cheo hicho / Red role = fewer customers talked to than the average of that role \u00B7 Officer 5.3 (6) \u00B7 Manager 6 (2)');
  assert.equal(line({ roleAvg: AVGS }, [REDM]), 'Cheo chekundu = Simu chini ya wastani wa cheo hicho / Red role = fewer customers talked to than the average of that role \u00B7 Manager 6 (2)', 'the roles in the picture only');
  // the picture function: the line is put in beside the caption, as text, from the rows in view; hints and the foot stay out of it
  const jpg = fnText(CALL, 'ripotiJpg_');
  assert.ok(/var redWords = roleJpgLine_\(S\.repData \|\| \{\}, repShown_\(\(S\.repData && S\.repData\.users\) \|\| \[\], roleSel && roleSel\.value \? roleSel\.value : ''\)\);/.test(jpg), 'read from the rows in view, the role picked included');
  assert.ok(/redEl\.textContent = redWords;/.test(jpg) && /clone\.insertBefore\(redEl, cap\.nextSibling\);/.test(jpg), 'as text, under the caption');
  // THE PICTURE IS DRAWN IN THE PAGE'S FONT (handbook Part 292): the drawing has no body, so the root carries the body's computed font itself; without it the picture came out in the browser's serif
  assert.ok(/var bs = getComputedStyle\(document\.body\);/.test(jpg) && /var fontCss = 'font-family:' \+ bs\.fontFamily/.test(jpg) && /style="' \+ esc\(fontCss\) \+ '"/.test(jpg), 'the root of the drawing says the page\'s font');
  assert.ok(jpg.indexOf("['.rangebar', 'button', '.hint', '.rpfoot']") < jpg.indexOf('var redWords'), 'the hints and the foot are dropped first, so the line is the one thing of the kind in the picture');
  // and the rows of the picture are the same rows as the screen\'s (one place filters by role)
  assert.ok(/var users = repShown_\(usersAll, role\);/.test(fnText(CALL, 'drawReports')) && /function repShown_\(rows, role\)/.test(CALL), 'one filter for the screen and the picture');
});

test('THE SERVER SENDS THE MARK AND THE AVERAGES THE PAGE DRAWS, AND THE PHONE PAGE\'S BUILD MOVED SO THE INSTALLED APP TAKES THE NEW PAGE', () => {
  const callBuild = /var CALL_BUILD = '([^']+)';/.exec(CALL)[1];
  assert.ok(callBuild > '2026-12-22-a', 'the page changed: its build moved on from the one before the red roles (' + callBuild + ')');
  assert.ok(read('api/_lib/role-reach.js').includes('reachLow'), 'the one place that decides sets the mark');
  for (const w of ['roleAvg', 'roleNote']) assert.ok(CORE.includes(w), 'the report answers ' + w);
  assert.ok(/out\.roleAvg = legendOf\(out\.users, avgs, lostLine_\)/.test(CORE) && /out\.roleNote = ROLE_NOTE/.test(CORE), 'the averages and the note come from the one place');
  assert.ok(!/reachLow|roleAvg/.test(REPORTS), 'the portal\'s Call Reports tab is not coloured (the owner said Ripoti of the calls interface)');
});
