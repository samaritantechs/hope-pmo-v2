/* THE PHONE'S RIPOTI AND THE CALL REPORTS TAB'S BY TEAM TABLE, AS THE PAGES DRAW THEM (handbook Part 186).

     "Even at "ripoti" in calls interface - no of calls should be no of dinstict customers someone talked too - then majaribio carry all
      portifolio dials."
     "at call reports tab, on Kwa timu / By team portfolio vs non-portfolio per team table replace the branch column with manager name"
                                                                                                              -- the owner, 1 Dec 2026

   The figures are made on the server (test/call.test.mjs holds them through the real call door, on both roads); these hold the two pages to
   drawing THOSE figures and no others under the names the owner gave. tools/browser-checks/call-ripoti.mjs and portal-reached.mjs see the
   same in a real browser. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const CALL = read('public/call.html');
const REPORTS = read('public/mod/reports.js');
const CORE = read('api/_lib/call-core.js');
/** Code without its comments: what runs, not what a note says about the past. */
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');

const a = CALL.indexOf('function drawReports('), b = CALL.indexOf("$('#bootRetry').onclick");
const RIPOTI = bare(CALL.slice(a, b));

test('RIPOTI DRAWS THE CUSTOMERS TALKED TO AS SIMU AND THE PORTFOLIO DIALS AS MAJARIBIO: in the tiles and in every officer\'s row, never the numbers rung or the dials of every kind', () => {
  assert.ok(a > 0 && b > a && RIPOTI.length > 4000, 'the Ripoti drawing code is found');
  // the tiles
  assert.ok(RIPOTI.includes("'<div class=\"kpi\"><div class=\"k-l\">Simu (walioongea) / Calls</div><div class=\"k-v\">' + known_(t.pfCalls) + '</div></div>'"), 'the first tile is the customers talked to');
  assert.ok(RIPOTI.includes("'<div class=\"kpi\"><div class=\"k-l\">Majaribio (portfolio) / Dials</div><div class=\"k-v\" style=\"color:var(--soft)\">' + money(t.pfDials || 0) + '</div></div>'"), 'the second is every portfolio dial');
  assert.ok(RIPOTI.indexOf('Simu (walioongea) / Calls') < RIPOTI.indexOf('Majaribio (portfolio) / Dials'), 'in that order');
  assert.ok(!/money\(t\.calls\)|money\(t\.dials\)|money\(t\.connected\)/.test(RIPOTI), 'no tile prints the numbers rung, the dials of every kind or the numbers reached of every kind');
  assert.ok(RIPOTI.includes("(t.pfCalls == null || !t.portfolio ? '\\u2014' : pct(t.pfCalls / t.portfolio))"), 'Reached % is the customers talked to out of the portfolio numbers rung, a dash where that is not known or nothing was rung');
  // the officers' rows
  assert.ok(RIPOTI.includes("'<td class=\"r\">' + known_(u.pfCalls) + '<div style=\"color:var(--soft);font-size:10px\">' + money(u.pfDials || 0) + ' maj.</div></td>'"), 'Simu with the portfolio dials under it');
  assert.ok(RIPOTI.includes("known_(u.pfExpected) + '</td><td class=\"r\">' + known_(u.pfDefaulter) + '</td>'"), 'COL and REC are the customers talked to by list');
  assert.ok(!/money\(u\.calls\)|money\(u\.dials\)|money\(u\.expected\)|money\(u\.defaulter\)/.test(RIPOTI), 'no cell prints the old counts');
  // the two list chips under the tiles count the same thing: the customers talked to on that list, never the numbers rung
  assert.ok(RIPOTI.includes("esc(CALL_CAT_LABEL_[c.category] || c.category) + ': ' + known_(c.connected)"), 'a list chip is the customers talked to on that list');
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
  assert.ok(known.length <= 450, 'short enough for a phone (' + known.length + ' characters; it is 421 as written): it stands above the tiles, so it is not allowed to grow');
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
  const i = src.indexOf("board('clTeam','Kwa timu / By team', 'portfolio vs non-portfolio per team', d.teams||[],");
  assert.ok(i > 0, 'the By team board is found');
  const board = src.slice(i, i + 700);
  assert.ok(board.includes("[col('manager','Manager'), col('team','Team'), col('calls','Calls','num'), col('dials','Dials','num'), col('duration','Talk time','dur'),"), 'the manager stands first, where the branch stood: ' + board.slice(0, 260));
  assert.ok(!board.includes("col('branch'"), 'and the branch is not drawn in this table any more');
  const core = bare(CORE);
  assert.ok(core.includes("import { leaderCell } from './parse.js';"), 'a role cell is read by the one definition of who it names');
  assert.ok(!/zone\.js/.test(core), 'and never from the file that reads the sign-in zone, which the call app does not import');
  assert.ok(core.includes('const teamManager = new Map(teamRows.map(t => [K(t.team), leaderCell(t.manager) || null]));'), 'from the teams the report already read');
  assert.ok(core.includes('manager: teamManager.get(K(t.team)) || null,'), 'each team\'s line carries it');
  assert.ok(core.includes('branch: teamBranch.get(K(t.team)) || null, manager:'), 'beside the branch, which is still sent');
  const rep = core.slice(core.indexOf('async function reportCore('), core.indexOf('async function report(db, [dev'));
  assert.equal((rep.match(/readTeamsAll\(db\)/g) || []).length, 1, 'the teams are read once, as before');
});

test('THE HELPER IS TOLD THE SAME (the standing order of 1 Dec: a change staff see teaches Claudian-PMO in the same commit): the card, the glossary and the two ready answers say what Ripoti counts', async () => {
  const cards = read('api/_lib/claudian-cards-data.js');
  const card = cards.slice(cards.indexOf('id: "calls-count-and-reached"'), cards.indexOf('id: "calls-search-book"'));
  assert.ok(card.includes("On the phone's Ripoti a call (Simu) is a customer talked to: a portfolio number spoken to longer than the minimum seconds"), 'the knowledge card');
  assert.ok(card.includes('Majaribio are all dials to portfolio numbers') && card.includes('Reached % is calls over portfolio numbers rung'));
  assert.ok(card.includes('On the web, Call Reports counts every number rung once a day'), 'and it tells the web tab apart, which still counts numbers rung');
  const glossary = read('api/_lib/claudian-knowledge.js');
  assert.ok(glossary.includes("on the phone\\'s Ripoti and the HOPE Calls slide a call (Simu) is a CUSTOMER TALKED TO: a portfolio number spoken to longer than the minimum seconds, once a day, and Majaribio are all portfolio dials."), 'the glossary the model reads on every question');
  assert.ok(glossary.includes('out of numbers rung (on Ripoti and the slide: of portfolio numbers).'));
  // the glossary rides in the front of EVERY question: what was added for this is short (the card carries the detail), and the front keeps room under its ceiling
  const know = await import('../api/_lib/claudian-knowledge.js');
  // 2,900 when Ripoti's lines went in (#868: about 240 characters for them, no more). 3,450 since Part 187 (1 Dec): the owner asked the helper to know HOPE's loan sizes and the two marks beside a customer's
  // name (about 500 characters more, in the same cached front; the front's own ceiling is held in test/claudian.test.mjs). Ripoti's two lines are still pinned whole above.
  // 4,100 since Part 200 (3 Dec): one line on how a loan is made and what the assessment is (about 600 characters: an officer asked what "assesment" means and was refused four times).
  // 4,100 until Part 201 (3 Dec): one line about the SMS button on the customer's sheet (about 290 characters).
  assert.ok(know.GLOSSARY.length <= 4400, 'the glossary stays short, it rides in the front of every question: ' + know.GLOSSARY.length);
  const faq = read('api/_lib/claudian-faq.js');
  const leader = faq.slice(faq.indexOf("id: 'call-report'"), faq.indexOf('// ---- the portal, by screen ----'));
  assert.ok(leader.includes('Simu (wateja alioongea nao: namba za portfolio alizoongea nazo zaidi ya sekunde {minSecs}, mara moja kwa siku)') && leader.includes('Majaribio chini yake (kila upigaji kwa namba za portfolio)'), 'the leader\'s ready answer, Swahili');
  assert.ok(leader.includes('Simu (customers talked to: portfolio numbers spoken to for longer than {minSecs} seconds, once a day), Majaribio under it (every dial to a portfolio number)') && leader.includes('Reached % is Simu out of the portfolio numbers rung.'), 'and English');
  const reached = faq.slice(faq.indexOf("id: 'reached'"), faq.indexOf("id: 'percentages'"));
  assert.ok(reached.includes('Kwenye Ripoti ya HOPE Calls inahesabiwa kwa namba za portfolio pekee') && reached.includes('On the Ripoti of HOPE Calls it is counted on portfolio numbers only: the customers you talked to out of the portfolio numbers you rang.'));
  const data = bare(read('api/_lib/claudian-data.js'));
  assert.ok(data.includes("today customers talked to ' + talked(ofDay('pfCalls')) + ', portfolio dials ' + said(ofDay('pfDials'))"), 'the helper\'s own-calls line reads the report\'s own two figures');
  assert.ok(data.includes("const talked = v => (rk ? said(v) : 'not known');"), 'and never says a figure the report says is not known');
});
