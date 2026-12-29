/* EVERYTHING THE THREE WEEKLY BONUS SCREENS SAY, ONE LANGUAGE AT A TIME, IN A REAL BROWSER (handbook Part 340): the REAL public/app.html, public/mod/bonus.js,
   points.js and accom.js against the REAL server over the repository's own fake database. The owner, 28 Dec 2026: "Have the headers in English only and I fact
   build the Sw and English tables so someone who needs sw the top switch should work" ... "The language issue is a whole system issue.. so going foward we really
   have a two language standard that's not mixed but my loan vocabs in English shouldn't change".

   test/one-language-screens.test.mjs holds the same thing on stand-ins of the core's counter, fold, card and message, and reaches every phrase of the three
   tables. THIS is the real core: its counter escapes what it is handed, its card adds buttons of its own, its message is a real element, and the top switch
   draws the screen again. What a stand-in cannot see is seen here: a phrase escaped twice (a person would read &#39; in the middle of a word), a word the real
   core adds, a part of a screen the switch does not draw again.

   HOW. The same visits are made twice, each on a made-up company of its own that begins the same: once with the page as it opens (English), once on a device
   that chose Swahili. Everything a person is shown on the way is written down as its words (the screen, each card a row opens, each message, each question, the
   big Excel), and the two collections are held to the tables by the repository's one comparison (test/one-language.mjs): a phrase of the tables reads as its
   Swahili, anything else is data and reads the same, and no piece joins two languages. Held:

     1. the Accommodation report: the week bar, the counters, the notes, a leader's card, a payment and taking it back, the admin's benchmark card (another
        role chosen, a save, a removal with its question, a save the server refuses), an older week, the running week, a week not begun;
     2. the Points report: the same, with the pilot, a card for each kind of status, keeping the week's calls, and the admin's three cards (weights, ladder,
        blacklist: saves, a refusal, taking each back with its question);
     3. Bonus earners: the same, with what each role can earn, one payment for both pieces, and the big Excel;
     4. the Accommodation tab as each kind of person reads it: a leader who met it, one who did not, one whose paperwork withholds it, one not measured, a role
        that takes no part, and the admin's supervising view with a leader's card;
     5. a company with no ladder, and one whose payment tables are not there yet;
     6. ONE PRESS OF THE TOP SWITCH draws each of the four screens (the three reports and the Accommodation tab) again whole, not its list alone, and a second
        press puts the English back word for word;
     7. no text anywhere shows an escaped character as letters, and a reason the admin typed with an & and a < in it reads as typed; the comparison was
        not empty; no page error.

   WHAT IS STILL IN TWO LANGUAGES ON THESE SCREENS, and so is set aside here BY NAME (and held to still be so: a thing let through must not outlive what it let
   through): the names on Finance's bar (the core's menu: "Pointi / Points"), the Close button and the cross of a card (the core's), the name of the total row
   in an Excel ("JUMLA / TOTAL": the core's one exporter writes it for every board of the system), and the reason the server gives when it refuses a save.
   Each is a later step of the owner's order; whoever brings one over takes its line out of this file.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-language-screens.mjs
   CHROME overrides the browser path; SHOTS=<dir> saves pictures (each screen in each language, and in Swahili in the dark theme); DUMP=<dir> writes what was
   collected in each language. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '', DUMP = process.env.DUMP || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { noteAnswersChanged } = await import(path.join(ROOT, 'api/_lib/answer-cache.js'));
const { portalApi, noteSettingsWritten } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));
const { weekMondayKey, addDaysKey } = await import(path.join(ROOT, 'api/_lib/time.js'));
const { ONBOARDING_STARTS } = await import(path.join(ROOT, 'api/_lib/onboarding.js'));
const { htmlWords, textWords, oneLanguage, phrasesIn } = await import(path.join(ROOT, 'test/one-language.mjs'));

/* ---- the weeks: worked out from today, so the check runs on any day ---- */
const THIS_MON = weekMondayKey(Date.now()), WEEK = addDaysKey(THIS_MON, -7), PREV = addDaysKey(THIS_MON, -14), AHEAD = addDaysKey(THIS_MON, 14);

/* ---- the made-up company. Last week: KONGOWE and MBEZI did well (their GMO and their manager meet the benchmark); UBUNGO sold 40 (its manager does not);
        TEGETA has a sales figure alone (its manager is not measured); MBAGALA did well, but its manager took the team on the day the leadership paperwork
        began and has neither paper on file (withheld once the grace has ended; met until then: whichever it is today is compared in both languages). ---- */
const T = (team, code, o = {}) => ({ team, zone: 'DAR EAST', team_code: code, gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, week) => ({ period: 'week', period_start: week, metric, scope: 'team', name, position: null, value, basis: 100, pct: value, recorded_at: addDaysKey(week, 7) + 'T07:00:00.000Z' });
const line = (team, s, c, r, week = WEEK) => [PM('sales', team, s, week), PM('collection', team, c, week), PM('recovery', team, r, week)];
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const BOARD = [BR('THE GMO', 'KONGOWE', { pfCalls: 12 }), BR('FIRST OFFICER', 'KONGOWE', { pfCalls: 60, pfDials: 70, duration: 1200 }), BR('SECOND OFFICER', 'MBEZI', { pfCalls: 30 }), BR('THIRD OFFICER', 'MBEZI', { pfCalls: 0, pfDials: 6, duration: 30 })];
const BENCH = { GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 90, amount: 40000 } };
// GOLD asks for 20 points from the daily tasks, which nobody of this company has: whoever reaches its points is LOCKED below it
const LADDER = [{ level: 'BRONZE', min: 5, bonus: 5000 }, { level: 'SILVER', min: 50, bonus: 9000 }, { level: 'GOLD', min: 100, bonus: 12000, need: { source: 'checklist', min: 20 } },
  { level: 'TITANIUM', min: 250, bonus: 20000 }, { level: 'PREMIUM', min: 500, word: 'Legend' }];
const REASON = 'on leave & back <soon>';       // typed by an admin: the page must draw it as typed, once (not a tag, not &amp;)
const code = (c, name, role, teams) => ({ code: c, name, role, teams, tabs: [], supervisor: null });
const tables = () => ({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify(BENCH) }],
  teams: [T('KONGOWE', 'KON 1', { gmo: 'THE GMO', manager: 'FIRST MANAGER' }), T('MBEZI', 'MBE 1', { gmo: 'THE GMO', manager: 'FIRST MANAGER' }), T('TEGETA', 'TEG 1', { manager: 'SECOND MANAGER' }),
    T('UBUNGO', 'UBU 1', { manager: 'THIRD MANAGER' }), T('MBAGALA', 'MBA 1', { manager: 'FOURTH MANAGER' })],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'GMO', tabs: ['accom'] }, { role: 'MANAGER', tabs: ['accom'] }, { role: 'HR CLERK', tabs: ['accom'] }],
  access_codes: [code('ADM1', 'THE ADMIN', 'ADMIN', []), code('GMO1', 'THE GMO', 'GMO', ['KONGOWE', 'MBEZI']), code('MGR2', 'SECOND MANAGER', 'MANAGER', ['TEGETA']),
    code('MGR3', 'THIRD MANAGER', 'MANAGER', ['UBUNGO']), code('MGR4', 'FOURTH MANAGER', 'MANAGER', ['MBAGALA']), code('HRC1', 'THE HR CLERK', 'HR CLERK', [])],
  performance_records: [...line('KONGOWE', 95, 95, 95), ...line('MBEZI', 95, 95, 95), ...line('UBUNGO', 40, 95, 95), ...line('MBAGALA', 95, 95, 95), PM('sales', 'TEGETA', 200, WEEK),
    ...line('KONGOWE', 95, 95, 95, PREV), ...line('MBEZI', 60, 95, 95, PREV)],
  team_holders: [{ team: 'MBAGALA', role: 'manager', name: 'FOURTH MANAGER', from_date: ONBOARDING_STARTS, to_date: '9999-12-31' }],
  leader_onboarding: [],
  call_users: [{ name: 'FIRST OFFICER', role: 'FIELD OFFICER' }, { name: 'SECOND OFFICER', role: 'FIELD OFFICER' }, { name: 'THIRD OFFICER', role: 'FIELD OFFICER' }],
  recommendations: [{ subject_kind: 'person', subject_name: 'FIRST OFFICER', weaknesses: ['a weakness', 'another'], status: 'active', created_at: addDaysKey(WEEK, 2) + 'T10:00:00.000Z' }],
  accommodation_payouts: [], points_payouts: [], points_call_weeks: [], loans: [],
  staff_registry: [], audit_log: [], checklist_entries: [], followup_photos: [], call_logs: [], call_agents: [], followup_status: [], followup_comments: [],
  repayment_snapshots: [], defaulter_snapshots: [], advance_requests: [], claudian_chats: [], demand_notices: [], received_payments: [], complaints: [], customer_locations: [], hints: [],
});
const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'], allTabs: true };
/** A company of its own, the same every time: the server keeps its answers and settings per database, so a new one starts them again. */
async function world(o = {}) {
  // no bonus_weeks table: the visits below press "Keep this week's calls" and change levels of a finished week, which the Monday lock would keep (handbook Part 352; portal-bonus-lock.mjs shows the lock in both languages)
  const db = fakeDb(tables(), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) }, missingTables: ['bonus_weeks', ...(o.missingTables || [])] });
  supabase.from = db.from; supabase.rpc = db.rpc; noteAnswersChanged(supabase); noteSettingsWritten(supabase);
  if (o.ladder !== false) {
    await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'ladder', role: '*', levels: LADDER }, Date.now());
    await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'SECOND OFFICER | ' + REASON }, Date.now());
  }
  return db;
}
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1200) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name), fullPage: true }); };

/** A page in a language: as it opens (English), or on a device that chose Swahili as the top switch would have. Its questions are answered yes and written down;
    what the server refuses is written down as the server worded it. */
async function pageOf(label, lang) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
  if (lang === 'sw') await ctx.addInitScript(() => { try { localStorage.setItem('hopeLang2', 'sw'); } catch (e) { /* no storage: English */ } });
  const page = await ctx.newPage();
  const p = { page, ctx, asked: [], refused: [] };
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => { p.asked.push(d.message()); return d.accept(); });
  page.on('response', r => { if (/\/api\/portal$/.test(r.url())) r.json().then(j => { if (j && (r.status() >= 300 || j.ok === false) && (j.error || j.note)) p.refused.push(String(j.error || j.note)); }, () => {}); });
  page.setDefaultTimeout(12000);
  return p;
}
async function signIn(page, c) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', c);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.waitForSelector('#nav button');
}
/** Wait until the screen has stopped changing (a draw after a save, a card drawn anew). */
async function still(page) {
  let last = null, same = 0;
  for (let i = 0; i < 80 && same < 3; i++) {
    const now = await page.evaluate(() => (document.getElementById('view') || {}).innerHTML.length + '|' + (document.getElementById('drawer') || {}).innerHTML.length + '|' + ((document.getElementById('toast') || {}).textContent || ''));
    same = now === last ? same + 1 : 0; last = now;
    await page.waitForTimeout(120);
  }
}
/** Open a screen of the bonus on a week and wait until it has drawn that week. The three reports are asked for the last full week by name when no week is
    given (the week goes with a person from one of them to the next, so "no week" would be the last one looked at); the Accommodation tab has no week. */
async function open(page, view, weekOf) {
  if (!weekOf && view !== 'accom') weekOf = WEEK;
  await page.evaluate(([v, w]) => go(v, w ? { weekOf: w } : undefined), [view, weekOf || '']);
  try {                                                                                          // drawn = a card's title is up, or (a week that has not begun has no list) the week bar's own arrow
    await page.waitForFunction(([v, w]) => S.view === v && (!w || (S.args && S.args.weekOf === w)) && (!!document.querySelector('#view .card-h') || /\u2192/.test((document.getElementById('view') || {}).textContent || '')), [view, weekOf || ''], { timeout: 12000 });
  }
  catch (e) {                                                                                    // say what the screen held instead: a bare timeout teaches nothing
    const held = await page.evaluate(() => JSON.stringify({ view: S.view, args: S.args, text: (document.getElementById('view') || {}).textContent.replace(/\s+/g, ' ').slice(0, 300), toast: (document.getElementById('toast') || {}).textContent }));
    throw new Error('the screen ' + view + ' of week ' + (weekOf || '(as it opens)') + ' was not drawn: ' + held);
  }
  await still(page);
}
/** The screen as it stands, the core's bar of tab names taken out of the word comparison (check 8a reads it). */
const viewOf = page => page.evaluate(() => {
  const v = document.getElementById('view').cloneNode(true);
  const pills = [...v.querySelectorAll('.grpbar')].map(x => x.textContent.replace(/\s+/g, ' ').trim());
  v.querySelectorAll('.grpbar').forEach(x => x.remove());
  return { html: v.innerHTML, text: v.textContent, pills };
});
/** The card a row opened, the core's own cross and Close button taken out of the word comparison (check 8b reads them). */
const cardOf = page => page.evaluate(() => {
  const d = document.getElementById('drawer').cloneNode(true), close = [];
  d.querySelectorAll('.dxbar').forEach(x => { x.querySelectorAll('[title]').forEach(b => close.push(b.getAttribute('title'))); x.remove(); });
  const last = d.lastElementChild;
  if (last && last.tagName === 'BUTTON' && /closeDrawer/.test(last.getAttribute('onclick') || '')) { close.push(last.textContent.trim()); last.remove(); }
  return { html: d.innerHTML, text: d.textContent, close };
});
const rowIndex = (page, name) => page.evaluate(n => [...document.querySelectorAll('#mainCard tbody tr[data-i]')].findIndex(tr => [...tr.children].some(td => (td.textContent || '').trim() === n)), name);
async function openRow(page, name) {
  const i = await rowIndex(page, name);
  if (i < 0) throw new Error('no row for ' + name);
  await page.locator('#mainCard tbody tr[data-i]').nth(i).click();
  await page.waitForFunction(() => /block|flex/.test(document.getElementById('drawerBg').style.display) && !!document.querySelector('#drawer h3'));
  await still(page);
}
const closeCard = async page => { await page.evaluate(() => closeDrawer()); await page.waitForTimeout(120); };

/* ---- ONE PASS: the same visits in one language, everything shown written down under the name of its part ---- */
async function pass(lang) {
  const got = { words: {}, refused: {}, texts: [], pills: [], close: [], files: {}, broke: '' };
  try { await visits(lang, got); }
  catch (e) { got.broke = String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').slice(0, 700); }
  return got;
}
async function visits(lang, got) {
  let part = '';
  const begin = name => { part = name; got.words[name] = got.words[name] || []; got.refused[name] = got.refused[name] || []; };
  // the minute a payment was written down is the clock's, and the two passes are a minute apart: it is told apart from every other word and held to be a moment
  const put = w => got.words[part].push({ what: w.what, parts: w.parts.map(x => x.replace(/\b\d{4}-\d\d-\d\d \d\d:\d\d\b/g, '(the minute it was paid)')) });
  /** A person's page, and the things it can write down. */
  const person = async c => {
    const p = await pageOf(lang + ' ' + c, lang);
    await signIn(p.page, c);
    const { page } = p;
    const take = async what => { const v = await viewOf(page); put(htmlWords(what, v.html)); got.texts.push([part + ', ' + what, v.text]); got.pills.push(...v.pills); };
    const card = async what => { const d = await cardOf(page); put(htmlWords(what, d.html)); got.texts.push([part + ', ' + what, d.text]); got.close.push(...d.close); };
    /** Do something that ends in a message, and write the message down (and every question it asked on the way, and what the server refused). */
    const said = async (what, act) => {
      const q0 = p.asked.length, r0 = p.refused.length;
      await page.evaluate(() => { const t = document.getElementById('toast'); t.textContent = ''; t.style.display = 'none'; });
      await act();
      await page.waitForFunction(() => { const t = document.getElementById('toast'); return !!t && t.style.display !== 'none' && !!(t.textContent || '').trim(); }, null, { timeout: 8000 });
      const text = await page.evaluate(() => document.getElementById('toast').textContent);
      p.asked.slice(q0).forEach((q, k) => { put(textWords(what + ': question ' + (k + 1), q)); got.texts.push([part + ', ' + what + ', a question', q]); });
      put(textWords(what + ': the message', text)); got.texts.push([part + ', ' + what + ', the message', text]);
      await still(page);
      got.refused[part].push(...p.refused.slice(r0));
    };
    const press = sel => () => page.locator(sel).first().click();
    return { ...p, take, card, said, press };
  };

  /* 1. THE ACCOMMODATION REPORT ----------------------------------------------------------------------------------------------------------------------------- */
  await world();
  let A = await person('ADM1');
  begin('the Accommodation report');
  await open(A.page, 'accomrep'); await A.take('the last full week');
  await shot(A.page, 'language-screens-accomrep-' + lang + '.png');
  await openRow(A.page, 'THE GMO'); await A.card('the card of a leader who met it');
  await A.said('a payment', A.press('#accomPayBtn')); await A.take('after the payment');
  await openRow(A.page, 'THE GMO'); await A.card('the card of a paid leader');
  await A.said('taking it back', A.press('#accomPayBtn'));
  for (const n of ['THIRD MANAGER', 'SECOND MANAGER', 'FOURTH MANAGER']) { await openRow(A.page, n); await A.card('the card of ' + n); await closeCard(A.page); }
  await A.page.selectOption('#accomBenchRole', 'OPM'); await still(A.page); await A.take('the benchmark card with a role that has none');
  for (const [id, v] of [['accomBenchSales', '80'], ['accomBenchCollection', '85'], ['accomBenchRecovery', '90'], ['accomBenchAmount', '30000']]) await A.page.fill('#' + id, v);
  await A.said('a benchmark saved', A.press('#accomBenchSave')); await A.take('the role is enrolled');
  await A.said('a benchmark removed', A.press('#accomBenchClear'));
  await A.page.fill('#accomBenchAmount', '-5');
  await A.said('a benchmark the server refuses', A.press('#accomBenchSave'));
  await open(A.page, 'accomrep', PREV); await A.take('an older week');
  await open(A.page, 'accomrep', THIS_MON); await A.take('the running week');
  await openRow(A.page, 'THE GMO'); await A.card('a card in the running week'); await closeCard(A.page);
  await open(A.page, 'accomrep', AHEAD); await A.take('a week that has not begun');

  /* 2. THE POINTS REPORT ------------------------------------------------------------------------------------------------------------------------------------ */
  begin('the Points report');
  await open(A.page, 'pointsrep'); await A.take('the last full week');
  await shot(A.page, 'language-screens-pointsrep-' + lang + '.png');
  for (const n of ['THE GMO', 'SECOND MANAGER', 'FIRST OFFICER', 'SECOND OFFICER', 'THIRD OFFICER']) { await openRow(A.page, n); await A.card('the card of ' + n); await closeCard(A.page); }
  await openRow(A.page, 'FIRST OFFICER');
  await A.said('a payment', A.press('#ptPayBtn')); await A.take('after the payment');
  await openRow(A.page, 'FIRST OFFICER'); await A.card('the card of a paid person');
  await A.said('taking it back', A.press('#ptPayBtn'));
  await A.said('keeping the week\'s calls', A.press('#view button[onclick="ptKeep_()"]')); await A.take('after the calls were kept');
  await A.said('the weights saved', A.press('#view button[onclick="ptWeightsSave_()"]')); await A.take('weights of the admin\'s own');
  await A.said('the weights taken back', A.press('#view button[onclick="ptWeightsClear_()"]'));
  await A.said('the ladder saved', A.press('#view button[onclick="ptLadderSave_()"]'));
  await A.said('the blacklist saved', A.press('#view button[onclick="ptBlackSave_()"]'));
  await A.said('the blacklist emptied', A.press('#view button[onclick="ptBlackClear_()"]')); await A.take('nobody blacklisted');
  await A.said('the ladder taken off', A.press('#view button[onclick="ptLadderClear_()"]')); await A.take('no ladder left');
  await A.page.selectOption('#ptWeightsRole', '*'); await A.page.waitForTimeout(200);   // the card opens on the first role (handbook Part 354); the general weights are the '*' choice
  await A.take('the general weights');
  await A.page.locator('#view input[id^="ptW_"]').first().fill('-3');
  await A.said('weights the server refuses', A.press('#view button[onclick="ptWeightsSave_()"]'));
  await open(A.page, 'pointsrep', PREV); await A.take('an older week');
  await open(A.page, 'pointsrep', THIS_MON); await A.take('the running week');
  await open(A.page, 'pointsrep', AHEAD); await A.take('a week that has not begun');
  await A.ctx.close();

  /* 3. BONUS EARNERS (a company of its own again: the last part emptied the ladder) --------------------------------------------------------------------------- */
  await world();
  A = await person('ADM1');
  begin('Bonus earners');
  await open(A.page, 'bonusearn'); await A.take('the last full week');
  await shot(A.page, 'language-screens-bonusearn-' + lang + '.png');
  await openRow(A.page, 'THE GMO'); await A.card('the card of somebody who earned both');
  await A.said('one payment for both', A.press('#bnPayBtn')); await A.take('after the payment');
  await openRow(A.page, 'THE GMO'); await A.card('the card of a paid earner');
  await A.said('taking it back', A.press('#drawer button[onclick="bonusPay_(false)"]'));
  const [dl] = await Promise.all([A.page.waitForEvent('download', { timeout: 20000 }), A.said('the big Excel', A.press('#view button[onclick="bonusExport_(this)"]'))]);
  got.files.excel = { name: dl.suggestedFilename(), text: fs.readFileSync(await dl.path(), 'utf8') };
  got.files.excel.total = (got.files.excel.text.match(/<td>(JUMLA|TOTAL)<\/td>/g) || []).length;       // the core's exporter names the total row (8e)
  put(htmlWords('the big Excel', got.files.excel.text.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<head[\s\S]*?<\/head>/gi, '').replace(/<td>(JUMLA|TOTAL)<\/td>/g, '<td></td>')));
  await open(A.page, 'bonusearn', PREV); await A.take('an older week');
  await open(A.page, 'bonusearn', THIS_MON); await A.take('the running week');
  await open(A.page, 'bonusearn', AHEAD); await A.take('a week that has not begun');

  /* 4. THE ACCOMMODATION TAB, AS EACH KIND OF PERSON READS IT ------------------------------------------------------------------------------------------------- */
  begin('the Accommodation tab');
  await open(A.page, 'accom'); await A.take('the admin supervises');
  await shot(A.page, 'language-screens-accom-supervise-' + lang + '.png');
  for (const n of ['THE GMO', 'THIRD MANAGER', 'FOURTH MANAGER']) { await openRow(A.page, n); await A.card('the supervisor\'s card of ' + n); await closeCard(A.page); }
  await A.ctx.close();
  for (const [c, what] of [['GMO1', 'a leader who met it'], ['MGR3', 'a leader who did not'], ['MGR4', 'a leader whose paperwork is not in'], ['MGR2', 'a leader not measured'], ['HRC1', 'a role that takes no part']]) {
    const L = await person(c);
    await open(L.page, 'accom'); await L.take(what);
    if (c === 'GMO1') await shot(L.page, 'language-screens-accom-own-' + lang + '.png');
    await L.ctx.close();
  }

  /* 5. NO LADDER, AND NO PAYMENT TABLES ------------------------------------------------------------------------------------------------------------------------ */
  await world({ ladder: false });
  A = await person('ADM1');
  begin('a company with no ladder');
  await open(A.page, 'pointsrep'); await A.take('the Points report');
  await openRow(A.page, 'THE GMO'); await A.card('a card with no ladder'); await closeCard(A.page);
  await open(A.page, 'bonusearn'); await A.take('Bonus earners');
  await A.ctx.close();
  await world({ missingTables: ['accommodation_payouts', 'points_payouts', 'points_call_weeks'] });
  A = await person('ADM1');
  begin('a company whose payment tables are not there');
  for (const [v, who] of [['accomrep', 'THE GMO'], ['pointsrep', 'FIRST OFFICER'], ['bonusearn', 'THE GMO']]) {
    await open(A.page, v); await A.take('the screen ' + v);
    await openRow(A.page, who); await A.card('a card on ' + v); await closeCard(A.page);
  }
  await A.ctx.close();
}

const run = {};
for (const lang of ['en', 'sw']) {
  run[lang] = await pass(lang);
  if (run[lang].broke) fail.push('the visits in ' + lang + ' could not go on -- ' + run[lang].broke);
  if (DUMP) fs.writeFileSync(path.join(DUMP, 'language-screens-' + lang + '.json'), JSON.stringify(run[lang], null, 1));
}

const SEEN = new Set();
let changed = 0, pieces = 0;
if (!run.en.broke && !run.sw.broke) {
  const parts = Object.keys(run.en.words);
  check('0. the same parts were visited in both languages', JSON.stringify(parts) === JSON.stringify(Object.keys(run.sw.words)), [parts, Object.keys(run.sw.words)]);
  const NUM = ['1', '2', '3', '4', '5a', '5b'];
  parts.forEach((name, k) => {
    const i = NUM[k] || String(k + 1);
    let en = run.en.words[name], sw = run.sw.words[name] || [];
    /* A refusal the server wrote in two languages is shown in the one chosen: where the whole of it is not on the screen, the half each side
       shows stands for it (it is data, the same reason in both), and the words around it are held to the tables as ever. */
    const reasons = [...new Set(run.en.refused[name])], server = [];
    reasons.forEach((r, k) => {
      const at = r.indexOf(' / ');
      if (at < 0 || en.some(w => w.parts.some(x => x.indexOf(r) >= 0))) { server.push(r); return; }
      const lift = (words, half) => words.map(w => ({ what: w.what, parts: w.parts.map(x => x.split(half).join('\u00a7R' + k)) }));
      check(i + ' (refusal ' + (k + 1) + '). ' + name + ': the reason is on the screen in the language chosen, alone', en.some(w => w.parts.some(x => x.indexOf(r.slice(at + 3)) >= 0))
        && sw.some(w => w.parts.some(x => x.indexOf(r.slice(0, at)) >= 0)) && !en.some(w => w.parts.some(x => x.indexOf(r.slice(0, at)) >= 0)), r);
      en = lift(en, r.slice(at + 3)); sw = lift(sw, r.slice(0, at));
    });
    let said = '', n = 0;
    try { n = oneLanguage(en, sw, name, { server, seen: SEEN }); } catch (e) { said = String((e && e.message) || e).split('\n').slice(0, 2).join(' '); }
    changed += n; pieces += en.reduce((a, w) => a + w.parts.length, 0);
    check(i + '. ' + name + ': every word shown reads in one language at a time, by the tables (' + en.length + ' things, ' + n + ' pieces changed by the switch)', !said && n > 0, said);
    check(i + ' (refusals). ' + name + ': what the server refused is the same refusal in both languages', JSON.stringify(run.en.refused[name]) === JSON.stringify(run.sw.refused[name]), [run.en.refused[name], run.sw.refused[name]]);
  });
  /* 7. nothing shows an escaped character as letters (a phrase escaped twice) */
  const ENTITY = /&(?:amp|lt|gt|quot|#39|#x27|apos);/;
  const twice = ['en', 'sw'].flatMap(l => run[l].texts.filter(([, t]) => ENTITY.test(t)).map(([what, t]) => l + ' ' + what + ': ' + (ENTITY.exec(t) || [''])[0] + ' in "' + t.slice(Math.max(0, t.search(ENTITY) - 40), t.search(ENTITY) + 30) + '"'));
  check('7a. no text anywhere shows an escaped character as letters (' + (run.en.texts.length + run.sw.texts.length) + ' texts read)', twice.length === 0, twice.slice(0, 5));
  const apostrophes = run.en.texts.filter(([, t]) => /Keep this week's calls|Take back "paid"|Finance's list|"half"/.test(t)).length;
  check('7b. and the phrases that carry a quote or an apostrophe were really among them', apostrophes >= 4, apostrophes);
  const typed = ['en', 'sw'].map(l => run[l].texts.filter(([what]) => what === 'the Points report, the card of SECOND OFFICER').map(([, t]) => t.includes(REASON)));
  check('7d. a reason the admin typed with an & and a < in it reads as typed on the person\'s card, in both languages', JSON.stringify(typed) === '[[true],[true]]', typed);
  check('7c. the comparison was not empty: the switch changed many hundreds of pieces and most phrases of the three tables were met', changed >= 600 && SEEN.size >= 170, { pieces, changed, phrasesMet: SEEN.size, ofTheThreeTables: phrasesIn(['public/mod/bonus.js', 'public/mod/points.js', 'public/mod/accom.js']).length });
  /* what the core draws follows the switch too (since the whole system reads one language at a time); a refusal still arrives from the server in two */
  const pills = [...new Set([...run.en.pills, ...run.sw.pills])], close = [...new Set([...run.en.close, ...run.sw.close])];
  check('8a. the names on Finance\'s bar follow the switch: each bar reads one language, and the two differ', pills.length > 0 && pills.every(x => !/ \/ /.test(x)) && run.en.pills.join('|') !== run.sw.pills.join('|'), pills);
  check('8b. a card\'s cross and Close button follow the switch: Close in English, Funga in Swahili', run.en.close.length > 0 && run.sw.close.length > 0 && run.en.close.every(x => x === 'Close') && run.sw.close.every(x => x === 'Funga'), close);
  const reasons = [...new Set(Object.values(run.en.refused).flat())];
  check('8c. the reason of a refused save arrives from the server in two languages, the screen showing one', reasons.length >= 2 && reasons.every(x => / \/ /.test(x)), reasons);
  check('8e. the total row of an Excel is one word in each language: TOTAL, JUMLA', run.en.files.excel && run.en.files.excel.total === 1 && run.sw.files.excel.total === 1
    && />TOTAL<\/td>/.test(run.en.files.excel.text) && />JUMLA<\/td>/.test(run.sw.files.excel.text) && !/JUMLA \/ TOTAL/.test(run.en.files.excel.text + run.sw.files.excel.text),
    [run.en.files.excel && run.en.files.excel.total, run.sw.files.excel && run.sw.files.excel.total]);
  check('8d. the big Excel is one file in each language, named the same', run.en.files.excel && run.sw.files.excel && run.en.files.excel.name === run.sw.files.excel.name && /\.xls$/.test(run.en.files.excel.name), [run.en.files.excel && run.en.files.excel.name, run.sw.files.excel && run.sw.files.excel.name]);
}

/* 6. ONE PRESS OF THE TOP SWITCH draws each screen again whole, and a second press puts the English back word for word ------------------------------------------ */
try {
  await world();
  const p = await pageOf('the switch', 'en');
  await signIn(p.page, 'ADM1');
  for (const view of ['accomrep', 'pointsrep', 'bonusearn', 'accom']) {
    await open(p.page, view);
    const en = await viewOf(p.page);
    await p.page.locator('#langBtn').click();
    await p.page.waitForFunction(() => document.getElementById('langBtn').textContent === 'EN' && !!document.querySelector('#view .card-h'));
    await still(p.page);
    const sw = await viewOf(p.page);
    if (SHOTS) {                                                                                  // the same screen in the dark theme, for the eye (nothing is held about it here)
      await p.page.locator('#themeBtn').click(); await p.page.waitForTimeout(250);
      await shot(p.page, 'language-screens-' + view + '-sw-dark.png');
      await p.page.locator('#themeBtn').click(); await p.page.waitForTimeout(150);
    }
    let said = '', n = 0;
    try { n = oneLanguage([htmlWords('the screen', en.html)], [htmlWords('the screen', sw.html)], 'the switch on ' + view); } catch (e) { said = String((e && e.message) || e).split('\n').slice(0, 2).join(' '); }
    check('6. the top switch on ' + view + ': one press draws the whole screen again in Swahili (' + n + ' pieces changed), with nothing asked', !said && n > 20 && p.asked.length === 0, said || p.asked);
    await p.page.locator('#langBtn').click();
    await p.page.waitForFunction(() => document.getElementById('langBtn').textContent === 'SW' && !!document.querySelector('#view .card-h'));
    await still(p.page);
    const back = await viewOf(p.page);
    check('6b. and a second press on ' + view + ' puts the English back word for word', back.text === en.text, [back.text.length, en.text.length]);
  }
  await p.ctx.close();
} catch (e) { fail.push('6. the top switch: the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 300)); }

check('9. no page error anywhere', errs.length === 0, errs.join(' || '));
await browser.close();
await new Promise(r => server.close(r));
for (const o of ok) process.stdout.write('  ok   ' + o + '\n');
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length) + '\n');
process.exit(fail.length ? 1 : 0);
