/* CLAUDIAN-PMO KNOWS WHAT THE SYSTEM HAS, AND TELLS EACH PERSON ONLY THEIR OWN GROUND (handbook Part 196; ledger A062).

     "Claudia should know not only the two marks but all the knowledge as we have here just give it per jurisdiction"   -- the owner, 2 Dec 2026
     "I told you I can't remember everything I asked and I hope you always leave nothing behind brother"              -- the owner, 2 Dec 2026

   Three things are held here, so that the next change cannot leave the helper behind without a test saying so:

     1. EVERY SCREEN HAS A CARD. The portal has 47 screens (ADMIN_TABS, the one list the sign-in grants from). A screen the helper has a note for and no card about is a screen it can only
        point at, so a new screen added without its card fails here, in the same commit that adds it (the standing order of 1 Dec: a change that staff will see teaches the helper).
     2. PER JURISDICTION. What a person is sent is decided by what they hold (their screens), their side (the phone or the portal) and their level (an officer or a leader). A phone person is sent
        the phone's cards and no portal card; a person who holds a screen is sent that screen's cards and nobody else's; the admin is sent all.
     3. THE WRITE-OFF IS NEVER SAID TO STAFF (the owner, 30 Nov: "staff must not know of write off or kufuta deni"). Its cards are bound to the Write-off tab and to nothing else, so only the audit's
        holders are ever sent them, and no other card says the word.
   And the few numbers the new cards state are the code's own, as every card's are (test/claudian-cards.test.mjs). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const K = await import('../api/_lib/claudian-cards.js');
const { TAB_NOTES } = await import('../api/_lib/claudian-knowledge.js');
const { ADMIN_TABS } = await import('../api/_lib/auth.js');
const { FLEET_PART_TABS } = await import('../api/_lib/fleet.js');
const { STAFF_WORDS, findWords } = await import('./staff-words.mjs');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const byId = new Map(K.CARDS.map(c => [c.id, c]));

const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
const PHONE_OFFICER = { source: 'call', allTabs: false, tabs: [], leader: false };
const PHONE_LEADER = { source: 'call', allTabs: false, tabs: [], leader: true };
const portal = (...tabs) => ({ source: 'portal', allTabs: false, tabs, leader: false });
const reach = subject => K.CARDS.filter(c => K.cardAllowed(c, subject)).map(c => c.id);

/* ---------------------------------------------------------------------------------------------------------------------------------------
   1. EVERY SCREEN HAS A CARD
   --------------------------------------------------------------------------------------------------------------------------------------- */
test('EVERY PORTAL SCREEN HAS A NOTE AND AT LEAST ONE KNOWLEDGE CARD (a new screen without its card fails here, in the commit that adds it)', () => {
  // a tick for one part of the cars (handbook Part 290) is not a screen of its own: it is a part of `fleet`, whose note and cards it rides on
  const SCREENS = ADMIN_TABS.filter(t => !FLEET_PART_TABS.includes(t));
  const noNote = SCREENS.filter(t => !TAB_NOTES[t]);
  assert.deepEqual(noNote, [], 'screens the helper has no one-line note for: add them to TAB_NOTES in api/_lib/claudian-knowledge.js and their words to TAB_KEYS');
  const named = new Set(K.CARDS.flatMap(c => c.tabs));
  const noCard = SCREENS.filter(t => !named.has(t));
  assert.deepEqual(noCard, [], 'screens no knowledge card is about: write the card (api/_lib/claudian-cards-data.js) in the same commit that adds the screen: ' + noCard.join(', '));
  assert.ok(K.CARDS.length >= 100, 'the set is ' + K.CARDS.length + ' cards');
});

test('EVERY SCREEN\'S CARDS ARE SENT TO A PERSON WHO HOLDS IT, AND ONLY TO THEM (the admin holds all)', () => {
  for (const tab of ADMIN_TABS) {
    const mine = K.CARDS.filter(c => c.tabs.length && c.tabs.every(t => t === tab));
    for (const c of mine) {
      assert.equal(K.cardAllowed(c, portal(tab)), true, c.id + ' is not sent to a person who holds ' + tab);
      assert.equal(K.cardAllowed(c, ADMIN), true, c.id + ' is not sent to the admin');
      const other = ADMIN_TABS.find(t => t !== tab);
      assert.equal(K.cardAllowed(c, portal(other)), false, c.id + ' is sent to a person who holds ' + other + ' and not ' + tab);
      assert.equal(K.cardAllowed(c, portal()), false, c.id + ' is sent to a person who holds no screen');
    }
  }
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   2. PER JURISDICTION
   --------------------------------------------------------------------------------------------------------------------------------------- */
const NEW_WEB = ['reports-present-play', 'reports-present-slides', 'reports-present-day-slide', 'reports-abnormal-rule', 'reports-abnormal-window', 'reports-abnormal-desk', 'reports-fureport-reading',
  'reports-leader-reports', 'reports-audit-report', 'reports-audit-par', 'reports-annual-reading', 'reports-annual-sources', 'reports-annual-deck',
  'defaulters-writeoff-tab', 'defaulters-writeoff-direct', 'defaulters-writeoff-confirm', 'admin-app-only-roles', 'admin-lost-phone', 'admin-announcement', 'admin-settings-groups'];
const NEW_PHONE = ['calls-customer-sheet', 'calls-pin-location', 'calls-bell-reminders', 'calls-app-update'];

/** WHO EACH OF THE 24 CARDS IS FOR, written down once more here on purpose: [the screens whose holders are sent it, the side, a leader's only]. A card's tabs are what keep it from a person
    whose ground it is not, so moving one is a decision with a reason in the commit, never a typo that every other test would read as just another valid card. */
const REACH = {
  'calls-customer-sheet': [[], 'phone', false], 'calls-pin-location': [[], 'phone', false], 'calls-bell-reminders': [[], 'both', false], 'calls-app-update': [[], 'phone', false],
  'defaulters-writeoff-tab': [['writeoff'], 'web', false], 'defaulters-writeoff-direct': [['writeoff'], 'web', false], 'defaulters-writeoff-confirm': [['writeoff'], 'web', false],
  'reports-present-play': [['present'], 'web', false], 'reports-present-slides': [['present'], 'web', false], 'reports-present-day-slide': [['present'], 'web', false],
  'reports-abnormal-rule': [['abnormal'], 'web', false], 'reports-abnormal-window': [['abnormal'], 'web', false], 'reports-abnormal-desk': [['abnormal'], 'web', false],
  'reports-fureport-reading': [['fureport'], 'web', false], 'reports-leader-reports': [['reports'], 'web', false],
  'reports-audit-report': [['auditrep'], 'web', false], 'reports-audit-par': [['auditrep', 'par'], 'web', false],
  'reports-annual-reading': [['annual'], 'web', false], 'reports-annual-sources': [['annual'], 'web', false], 'reports-annual-deck': [['annual'], 'web', false],
  'admin-app-only-roles': [['settings'], 'web', false], 'admin-lost-phone': [['settings'], 'web', false], 'admin-announcement': [['settings', 'upload'], 'web', false], 'admin-settings-groups': [['settings'], 'web', false],
};

test('EACH NEW CARD IS FOR THE PEOPLE IT WAS WRITTEN FOR: the 24 cards of Part 196 have the screens, the side and the level written down, and nothing else was moved', () => {
  assert.equal(Object.keys(REACH).length, 24);
  assert.deepEqual([...NEW_WEB, ...NEW_PHONE].sort(), Object.keys(REACH).sort(), 'the two lists below and this table name the same 24 cards');
  for (const [id, [tabs, where, leader]] of Object.entries(REACH)) {
    const c = byId.get(id);
    assert.ok(c, id + ' is not a card any more');
    assert.deepEqual(c.tabs, tabs, id + ' is for the holders of ' + JSON.stringify(tabs));
    assert.equal(c.where, where, id + ' is for the ' + where);
    assert.equal(!!c.leader, leader, id + ' leader flag');
  }
});

/** THE POINTS CARDS (handbook Part 258), written down once more as the 24 above are, so that moving one is a decision with a reason in the commit and not a typo every other test would read as just
    another valid card: all three are for the holders of the Points report, on the portal, and for nobody else. */
const POINTS_REACH = { 'hr-points-report': [['pointsrep'], 'web', false], 'hr-points-setup': [['pointsrep'], 'web', false], 'hr-points-calls-kept': [['pointsrep'], 'web', false] };

test('THE POINTS CARDS ARE FOR THE HOLDERS OF THE POINTS REPORT: its screen, the portal, no leader flag; sent to them and to the admin, never to the phone or to a person of another screen', () => {
  assert.deepEqual(K.CARDS.filter(c => c.tabs.length && c.tabs.every(t => t === 'pointsrep')).map(c => c.id).sort(), Object.keys(POINTS_REACH).sort(), 'the three cards below are the only ones about the Points report alone (the Funds and Finance menu card names it among the group\'s tabs)');
  for (const [id, [tabs, where, leader]] of Object.entries(POINTS_REACH)) {
    const c = byId.get(id);
    assert.ok(c, id + ' is not a card any more');
    assert.deepEqual(c.tabs, tabs, id + ' is for the holders of ' + JSON.stringify(tabs));
    assert.equal(c.where, where, id + ' is for the ' + where);
    assert.equal(!!c.leader, leader, id + ' leader flag');
    assert.equal(K.cardAllowed(c, portal('pointsrep')), true, id + ' is not sent to a holder of the Points report');
    assert.equal(K.cardAllowed(c, ADMIN), true, id + ' is not sent to the admin');
    for (const who of [PHONE_OFFICER, PHONE_LEADER, portal(), portal('advreq', 'advrep', 'accomrep', 'settings', 'dashboard', 'weekly')]) assert.equal(K.cardAllowed(c, who), false, id + ' is sent to a person who does not hold the Points report: ' + JSON.stringify(who));
  }
});

test('PER JURISDICTION: a phone person is sent the phone\'s new cards and not one portal card, whatever the question', () => {
  for (const who of [PHONE_OFFICER, PHONE_LEADER]) {
    const got = new Set(reach(who));
    for (const id of NEW_PHONE) assert.ok(got.has(id), id + ' is not sent to the phone');
    for (const id of NEW_WEB) assert.ok(!got.has(id), id + ' (a portal card) is sent to the phone');
  }
  // and the web-only ones are held back by the engine itself, not by their words
  for (const id of NEW_WEB) assert.equal(K.cardAllowed(byId.get(id), PHONE_LEADER), false, id);
});

test('PER JURISDICTION: each office person is sent the cards of the screens they hold and none of another department\'s', () => {
  const HR = portal('advreq', 'advappr', 'advrep', 'leavereq');
  const LAWYER = portal('legal', 'dashboard');
  const MANAGER = portal('dashboard', 'weekly', 'reports', 'defexp', 'expdfrep', 'followup', 'present');
  const AUDITOR = portal('auditrep', 'annual', 'par', 'writeoff');
  const got = who => new Set(reach(who));
  assert.ok(got(MANAGER).has('reports-leader-reports') && got(MANAGER).has('reports-present-play') && got(MANAGER).has('reports-present-day-slide'), 'a manager is taught Leader Reports and the Presentation');
  assert.ok(!got(MANAGER).has('reports-audit-report') && !got(MANAGER).has('reports-annual-reading') && !got(MANAGER).has('defaulters-writeoff-tab'), 'a manager is not taught the audit\'s screens');
  assert.ok(got(AUDITOR).has('reports-audit-report') && got(AUDITOR).has('reports-audit-par') && got(AUDITOR).has('reports-annual-deck') && got(AUDITOR).has('defaulters-writeoff-confirm'), 'the audit is taught its own');
  assert.ok(!got(AUDITOR).has('reports-present-play') && !got(AUDITOR).has('admin-lost-phone') && !got(AUDITOR).has('reports-abnormal-rule'), 'the audit is not taught the Presentation, the Settings or Abnormal Payments');
  assert.ok(!got(HR).has('reports-audit-report') && !got(HR).has('reports-leader-reports') && !got(HR).has('admin-app-only-roles') && !got(HR).has('defaulters-writeoff-tab'), 'HR is not taught the audit, leaders\' or Settings screens');
  assert.ok(!got(LAWYER).has('reports-annual-reading') && !got(LAWYER).has('admin-announcement') && !got(LAWYER).has('reports-abnormal-window'), 'a lawyer is not taught Annual Rep, the announcement or Abnormal Payments');
  assert.ok(got(portal('abnormal')).has('reports-abnormal-rule') && got(portal('abnormal')).has('reports-abnormal-window'));
  assert.ok(got(portal('fureport')).has('reports-fureport-reading'));
  assert.ok(got(portal('settings')).has('admin-lost-phone') && got(portal('settings')).has('admin-app-only-roles') && got(portal('settings')).has('admin-settings-groups'), 'whoever holds Settings is taught the admin\'s rules');
  assert.ok(got(portal('upload')).has('admin-announcement') && got(portal('settings')).has('admin-announcement'), 'posting needs Upload, the card is in Settings: either holder is taught it');
  assert.ok(got(ADMIN).size === K.CARDS.length, 'the admin is sent every card');
  // the portal side is sent the phone's cards too (how the phone works is nothing restricted)
  for (const id of NEW_PHONE) assert.ok(got(portal('dashboard')).has(id), id + ' is not sent to a portal person');
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   3. THE WRITE-OFF IS NEVER SAID TO STAFF
   --------------------------------------------------------------------------------------------------------------------------------------- */
/** The device-lock card says a company PHONE is "written off" (its own screen's word for a phone that will never come back); it is nothing to do with the debt write-off and it reaches only the two
    screens that lock a phone. Named here so that it is a decision and not an accident. */
const DEVICE_LOCK_WORD = new Set(['hr-device-lock']);

test('THE WRITE-OFF IS NEVER SAID TO STAFF: the cards that speak of it are bound to the Write-off tab and to nothing else, and no other card says its words', () => {
  const speaks = K.CARDS.filter(c => findWords(c.text, STAFF_WORDS).length || /\b(direct write-off|direct list|18 months)\b/i.test(c.text));
  assert.ok(speaks.length >= 3, 'the three Write-off cards say it');
  for (const c of speaks.filter(c => !DEVICE_LOCK_WORD.has(c.id))) {
    assert.deepEqual(c.tabs, ['writeoff'], c.id + ' says the write-off and is not bound to the Write-off tab alone: ' + JSON.stringify(c.tabs));
    assert.equal(c.where, 'web', c.id);
    for (const who of [PHONE_OFFICER, PHONE_LEADER, portal(), portal('dashboard', 'followup', 'weekly', 'legal', 'settings', 'advreq', 'defexp', 'expdfrep')]) assert.equal(K.cardAllowed(c, who), false, c.id + ' is sent to a person who does not hold the Write-off tab');
    assert.equal(K.cardAllowed(c, portal('writeoff')), true, c.id + ' is not sent to the audit');
  }
  for (const c of K.CARDS.filter(c => !c.tabs.includes('writeoff'))) {
    if (DEVICE_LOCK_WORD.has(c.id)) { assert.deepEqual(c.tabs.sort(), ['devlock', 'devunlock']); continue; }
    assert.deepEqual(findWords(c.text, STAFF_WORDS), [], c.id + ' says the write-off to people who do not hold it');
    assert.ok(!/\b(direct write-off|direct list)\b/i.test(c.text), c.id + ' names the direct list');
  }
  // the keys that would bring a Write-off card are not in any other card either
  const woKeys = new Set(K.CARDS.filter(c => c.tabs.includes('writeoff')).flatMap(c => c.keys));
  for (const c of K.CARDS.filter(c => !c.tabs.includes('writeoff'))) for (const k of c.keys) assert.ok(!woKeys.has(k), c.id + ' shares the key ' + k + ' with a Write-off card');
});

test('THE EXTRA FOLLOWUP CHECKLIST IS TOLD TO EVERYBODY IN THE STAFF\'S WORDS, THE WRITE-OFF TO THE AUDIT ALONE (the mark\'s and the sheet\'s cards say "Extra followup" and no more)', () => {
  for (const id of ['defaulters-extra-followup-mark', 'calls-customer-sheet']) {
    const c = byId.get(id);
    assert.deepEqual(findWords(c.text), [], id + ' says more than the staff\'s words');
    assert.equal(K.cardAllowed(c, PHONE_OFFICER), true, id + ' is not sent to the phone');
  }
  assert.match(byId.get('calls-customer-sheet').text, /Extra followup/);
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   4. THE NUMBERS THE NEW CARDS STATE ARE THE CODE'S OWN
   --------------------------------------------------------------------------------------------------------------------------------------- */
const num = (re, text, what) => { const m = re.exec(text); assert.ok(m, 'the code has no ' + what + ' any more (' + re + ')'); return Number(m[1]); };
const card = id => byId.get(id).text;

test('THE NUMBERS THE NEW CARDS STATE ARE THE CODE\'S OWN: the Presentation, Abnormal Payments, the write-off, the announcement, the pin, the bell and the update', () => {
  const PRES = src('public/mod/present.js'), APP = src('public/app.html'), PORTAL = src('api/_lib/portal-core.js'), WO = src('api/_lib/writeoff.js'), OLD = src('api/_lib/old-line.js');
  const CALL = src('public/call.html'), NOTIFY = src('api/_lib/notify.js'), UPD = src('android/app/src/main/java/com/samaritantechs/hopecalls/Updater.java');
  // Presentation: 45 seconds a slide, 5 to 300, the figures fetched again every 3 minutes
  assert.equal(num(/var PRES_SECS_DEFAULT = (\d+);/, APP, 'PRES_SECS_DEFAULT'), 45); assert.match(card('reports-present-play'), /45 if none/);
  assert.ok(/Math\.max\(5, Math\.min\(300,/.test(PRES) && /min="5" max="300"/.test(PRES)); assert.match(card('reports-present-play'), /type 5 to 300/);
  assert.equal(num(/var PRES_REFRESH_MS = (\d+) \* 60 \* 1000;/, PRES, 'PRES_REFRESH_MS'), 3); assert.match(card('reports-present-play'), /every 3 minutes/);
  // Abnormal Payments: a multiple of 500 by default, windows of at most 60 days, the book keeps this week and last
  assert.equal(num(/const ABN_STEP_DEFAULT = (\d+);/, PORTAL, 'ABN_STEP_DEFAULT'), 500); assert.match(card('reports-abnormal-rule'), /\(500 unless Settings changes it\)/);
  assert.equal(num(/const ABN_WINDOW_DAYS = (\d+);/, PORTAL, 'ABN_WINDOW_DAYS'), 60); assert.match(card('reports-abnormal-window'), /longer than 60 days is cut/);
  assert.match(PORTAL, /const receivedKeptFrom_ = nowMs => addDaysKey\(weekMondayKey\(nowMs\), -7\);/); assert.match(card('reports-abnormal-window'), /only this week and last week/);
  // Write-off: more than 18 months, seven reasons, up to five papers, death or disability or three reasons
  assert.equal(num(/export const OLD_MONTHS = (\d+);/, OLD, 'OLD_MONTHS'), 18); assert.match(card('defaulters-writeoff-tab'), /over 18 months old/); assert.match(card('defaulters-writeoff-confirm'), /over 18 months/);
  const reasons = [...WO.matchAll(/Object\.freeze\(\{ n: (\d), sw: '[^']*', en: '([^']*)' \}\)/g)].map(m => m[2]);
  assert.deepEqual(reasons, ['Death', 'Permanent disability', 'Demand notice', 'Debt collector', 'Court case', 'Bankruptcy', 'Disappeared']);
  assert.match(card('defaulters-writeoff-tab'), /seven reasons \(death, permanent disability, demand notice, debt collector, court case, bankruptcy, disappeared\)/);
  assert.equal(num(/export const FILE_MAX = (\d+);/, WO, 'FILE_MAX'), 5); assert.match(card('defaulters-writeoff-tab'), /up to five papers/);
  assert.match(WO, /export const RULE = Object\.freeze\(\{ direct: Object\.freeze\(\[1, 2\]\), ticks: 3 \}\);/); assert.match(card('defaulters-writeoff-direct'), /death or permanent disability is ticked, or any three reasons/);
  // the announcement: 500 characters, a picture FILE under about 450 KB (the server's 600 KB is the picture as sent)
  assert.equal(num(/const ANNOUNCE_MAX_TEXT = (\d+);/, PORTAL, 'ANNOUNCE_MAX_TEXT'), 500); assert.match(card('admin-announcement'), /up to 500 characters/);
  // The server's 600 KB is the length of the picture AS SENT (base64, a third longer than the file), so the FILE the card names is "about 450 KB": worked out here from the
  // server's own number and its own comparison, never typed (handbook Part 196, addendum 1: the card first said "under 600 KB", which the server refuses from about 450 KB up).
  assert.equal(num(/const ANNOUNCE_MAX_IMAGE = (\d+) \* 1024;/, PORTAL, 'ANNOUNCE_MAX_IMAGE'), 600); assert.match(PORTAL, /if \(image\.length > ANNOUNCE_MAX_IMAGE\) \{/);
  const annFileKb = Math.floor((600 * 1024 - 'data:image/jpeg;base64,'.length) / 4) * 3 / 1024;
  assert.ok(annFileKb > 445 && annFileKb < 455, 'the largest file the server takes is about 450 KB: ' + annFileKb.toFixed(1)); assert.match(card('admin-announcement'), /a picture file under about 450 KB/);
  assert.equal(num(/var ANN_MAX_ENCODED = (\d+) \* 1024;/, APP, 'ANN_MAX_ENCODED'), 600);
  // where it is shown: the portal page alone asks, inside start() (after sign-in); no other page asks at all
  assert.match(card('admin-announcement'), /over every portal screen after sign-in/); assert.match(card('admin-announcement'), /The sign-in screen and HOPE Calls do not show it/);
  for (const f of ['public/call.html', 'public/home.html', 'public/upload.html', 'public/dashboard.html', 'public/mkopo.html']) assert.ok(!/api_announcement|annCheck/.test(src(f)), f + ' never asks for the announcement (when one does, the card and the Settings card change with it)');
  { const startFn = /\nfunction start\(me\)\{[\s\S]*?\n\}\n/.exec(APP)[0], calls = APP.match(/\bannCheck\(\)/g) || [];
    assert.equal(calls.length, 3, 'annCheck() is its definition and two calls'); assert.equal((startFn.match(/\bannCheck\(\)/g) || []).length, 2, 'and both calls are inside start(me): after sign-in'); }
  assert.match(PORTAL, /includes\('upload'\)\) throw forbidden\('Upload permission is required to post an announcement/); assert.match(card('admin-announcement'), /needs the Upload permission/);
  // the customer's pin: twenty seconds, 25 m stops it early, worse than 100 m is not saved quietly
  assert.equal(num(/LOCPIN_GOOD_M = (\d+),/, CALL, 'LOCPIN_GOOD_M'), 25); assert.equal(num(/LOCPIN_OK_M = (\d+),/, CALL, 'LOCPIN_OK_M'), 100); assert.equal(num(/LOCPIN_WAIT_MS = (\d+),/, CALL, 'LOCPIN_WAIT_MS'), 20000);
  assert.match(card('calls-pin-location'), /up to 20 seconds/); assert.match(card('calls-pin-location'), /stops early at 25 m/); assert.match(card('calls-pin-location'), /worse than 100 m/); assert.match(card('calls-pin-location'), /from 25 m or more away/);
  // the bell: every three hours, 09:00 to 21:00
  assert.match(NOTIFY, /export const PROMISE_DAY_MS = 12 \* 3600 \* 1000;/); assert.match(NOTIFY, /15:00, 18:00 and 21:00/); assert.match(card('calls-bell-reminders'), /every three hours/); assert.match(card('calls-bell-reminders'), /09:00, 12:00, 15:00, 18:00 and 21:00/);
  // the update: Later holds until the next launch and no longer
  assert.equal(num(/private static final long SKIP_FOR_MS = (\d+)L;/, UPD, 'SKIP_FOR_MS'), 0); assert.match(card('calls-app-update'), /Later only closes the question until the next launch/);
  assert.match(UPD, /"Sasisha \/ Update"/); assert.match(UPD, /"Baadaye \/ Later"/);
  // the Audit report: a chronic loan is more than 90 days overdue
  assert.match(APP + src('public/mod/reports.js'), /Chronic \(> 90 days\)/); assert.match(card('reports-audit-par'), /more than 90 days overdue/);
});

test('THE ADMIN\'S RULES ARE THE CODE\'S: the app-only roles card says what the sign-in says, and the lost-phone card names the buttons that are there', () => {
  const GATE = src('api/_lib/link-gate.js'), ADM = src('public/mod/admin.js');
  assert.match(GATE, /APP_ONLY_WORDS = 'Cheo chako kinaingia kwa app ya HOPE Calls tu/); assert.match(GATE, /Your role signs in through the installed HOPE Calls app only, not through the web link/);
  assert.match(card('admin-app-only-roles'), /told to use the app/); assert.match(card('admin-app-only-roles'), /Nothing is ticked at first/);
  assert.match(ADM, /Vyeo vinavyoingia kwa app tu \/ Roles that sign in through the app only/);
  assert.match(ADM, /Simu imepotea au imeibiwa \/ Phone lost or stolen/); assert.match(ADM, /Simu imepotea au imeibiwa\? USIBADILISHE msimbo/);
  assert.match(card('admin-lost-phone'), /never change or delete its access code/); assert.match(card('admin-lost-phone'), /Officer locations/);
  assert.match(ADM, /Tangazo \/ Announcement/); assert.match(ADM, /Ondoa \/ Take it down/);
  assert.match(card('admin-announcement'), /Take it down/);
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   5. WHAT THE SECOND READER FOUND STAYS FOUND (handbook Part 196, addendum 1)

   A reader put every claim of the 24 new cards to the code (about 229 claims) and found eighteen that said more than the code does. Each was
   checked by hand before a word was changed. A corrected sentence is held here to the LINE it was corrected from, so that the card and the
   code cannot part again without a red test: when the code changes, change the card in the same commit (the standing order of 1 Dec, A056).
   --------------------------------------------------------------------------------------------------------------------------------------- */
test('THE CORRECTED CARDS ARE HELD TO THE LINES THEY WERE CORRECTED FROM: a lost phone\'s new code, what the Followup Report\'s dates filter, the deck\'s empty sections, the whole-book PAR, the permissions asked, the day slide, the complaints, the confirmation, the pin, the years', () => {
  const PORTAL = src('api/_lib/portal-core.js'), ADM = src('public/mod/admin.js'), APP = src('public/app.html'), CALL = src('public/call.html'), CORE = src('api/_lib/call-core.js');
  const PRES = src('public/mod/present.js'), REP = src('public/mod/reports.js'), DECK = src('public/deck/annual-ppt.js'), ANN = src('api/_lib/annual.js'), WOP = src('public/mod/writeoff.js');
  const MAIN = src('android/app/src/main/java/com/samaritantechs/hopecalls/MainActivity.java');

  // 3. a lost phone: a new code is made only when one is typed; a handset is marked only if one is signed in under the name
  assert.match(PORTAL, /async function phoneLost\(db, user, p, nowMs = Date\.now\(\)\) \{[\s\S]{0,1200}?\n  if \(newCode\) \{/, 'phoneLost makes a code only when one was typed');
  assert.match(ADM, /Left empty, the old code is only shut and you make the person a new code later/); assert.match(ADM, /No HOPE Calls handset was signed in under that name/);
  assert.match(card('admin-lost-phone'), /Type the person's new code there or make one later/); assert.match(card('admin-lost-phone'), /a HOPE Calls handset under that name is marked lost/);
  assert.ok(!/the person gets a new code/.test(card('admin-lost-phone')), 'the card no longer promises a new code');

  // 4. the Followup Report: the dates are on the comments' read alone; Customers, Touched and By status are the whole register
  const fr = /async function followupReport\(db, user, \{ from, to \}, nowMs\) \{[\s\S]*?\n\}\n/.exec(PORTAL)[0];
  assert.match(fr, /from\('followup_status'\)\s*\.select\('ref, team, full_name, contact, status, arrears, fu_status'\), user\.teams\)\),/, 'the register is read with no date on it');
  assert.equal((fr.match(/\.gte\('created_at', fromKey\)/g) || []).length, 1, 'one read carries the dates: the comments');
  assert.match(fr, /totals: \{ customers: mineFu\.length, touched: mineFu\.filter\(r => r\.fu_status\)\.length, comments: mineCm\.length,/);
  assert.match(APP, /kpi\('Comments logged', money\(d\.totals\.comments\), d\.from\+' → '\+d\.to\)/, 'the page prints the dates under Comments logged, and under no other tile');
  assert.match(card('reports-fureport-reading'), /The dates govern the comments only/); assert.match(card('reports-fureport-reading'), /whole follow-up register whatever the dates/);

  // 5. the annual deck: the three books always get a slide (it says why when empty); the year's own slides with no data are left out
  assert.equal((DECK.match(/sayWhy\('(Portfolio at risk|Active portfolio|Legal performance)',/g) || []).length, 6, 'each of the three book sections says why in two cases: not readable, and empty');
  assert.match(DECK, /A section that cannot be read gets a slide that\s+says why, never a silent gap/); assert.match(DECK, /the slide is left out and the contents slide\s+says what is in/);
  assert.match(card('reports-annual-deck'), /always get a slide, which says why when the section is empty or you lack the screen/); assert.match(card('reports-annual-deck'), /Any other slide with no data is left out/);

  // 6 and 13. the Audit report's whole book is the defaulter deck's rows: PAR over 30 is over THEIR balance; chronic is the status or more than 90 days
  assert.match(PORTAL, /par: pctOf\(bookArrears, bookBalance\), par30: pctOf\(over30Book, bookBalance\),/); assert.match(PORTAL, /bookArrears \+= num\(r\.arrears\); bookBalance \+= num\(r\.balance\);/);
  assert.match(PORTAL, /const isChronic = \/CHRON\/i\.test\(String\(r\.status \|\| ''\)\) \|\| d > 90;/);
  assert.match(card('reports-audit-par'), /over the balance of all customers in arrears, not of every loan/); assert.match(card('reports-audit-par'), /a Chronic status or more than 90 days overdue/);

  // 7. the permissions the app asks again for at each launch: the four it names, and no other
  const ask = /private void requestMissingPermissions\(\) \{[\s\S]*?\n    \}\n/.exec(MAIN)[0];
  for (const p of ['READ_CALL_LOG', 'ACCESS_FINE_LOCATION', 'CAMERA', 'POST_NOTIFICATIONS']) assert.ok(ask.includes('Manifest.permission.' + p), 'the launch asks for ' + p);
  assert.deepEqual([...new Set([...ask.matchAll(/Manifest\.permission\.([A-Z_]+)/g)].map(m => m[1]))].sort(), ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'CAMERA', 'POST_NOTIFICATIONS', 'READ_CALL_LOG']);
  assert.match(card('calls-app-update'), /re-asks for a missing call-log, location, camera or notification permission/);

  // 8 and 9. the day slide: twelve tiles; each Recovered tile carries its own uncollected as a line; the deduction line is only for holders of that tab, so the card does not name it
  const kpi = /slides\.push\(\{ id:'kpi', kind:'kpi', grid:'4x3'[\s\S]*?\}\]\}\);/.exec(PRES)[0];
  assert.equal((kpi.match(/\{ l:'/g) || []).length, 12, 'twelve tiles');
  assert.match(kpi, /\{ l:'Recovered this week', v:'TZS '\+money\(weekRecovered\), s:colUp \? \['of TZS '\+money\(weekUncollected\)\+' uncollected',/, 'the week\'s uncollected is a line under the week\'s recovery, not a tile');
  assert.match(PRES, /function presDedLine_\(pd\)\{\s*\n\s*if \(!pd \|\| !allowed\('deduct'\)\) return '';/, 'the deduction line is drawn for holders of PMO Deduction alone');
  assert.match(card('reports-present-day-slide'), /twelve tiles/); assert.match(card('reports-present-day-slide'), /each carry their own period's uncollected and percentage/);
  assert.ok(!/deduct/i.test(card('reports-present-day-slide')), 'a card every holder of the Presentation is sent does not name a line only holders of PMO Deduction are shown');

  // 10. the phone's sheet shows the customer's complaints, the ten newest, open or not (open ones red)
  // (since Part 217 the read asks for every number the customer's complaints may be filed under: the REF, the docket, the other loans: customerRefKeys, docket.js; still the ten newest)
  // (since the owner's privacy order of 14 Dec the select no longer asks for complainant at all: who filed it never shows at the customer card)
  assert.match(CORE, /from\('complaints'\)\s*\.select\('category, details, status, created_at'\)\s*\.in\('ref', customerRefKeys\(ref\)\)\.order\('created_at', \{ ascending: false \}\)\.limit\(10\)/);
  assert.match(CALL, /var open = String\(c\.status \|\| ''\)\.toUpperCase\(\) !== 'RESOLVED';/); assert.match(CALL, /border-left:3px solid ' \+ \(open \? 'var\(--bad\)' : 'var\(--soft\)'\)/);
  assert.match(card('calls-customer-sheet'), /Their complaints \(ten newest, open ones red\) show above the history/);

  // 11 and 12. the confirmation: the note is optional; the screens that leave the arrears out are the ones the card names
  assert.match(WOP, /Maelezo ya uthibitisho \(hiari\) \/ Confirmation note \(optional\)/);
  assert.match(PORTAL, /export const LEFT_OUT_SCREENS = new Set\(\['dashboard', 'dashboardFull', 'weekly', 'leaderReports', 'teamProgress'\]\);/);
  assert.match(card('defaulters-writeoff-confirm'), /\(note optional\)/); assert.match(card('defaulters-writeoff-confirm'), /The dashboard, weekly and leader reports and phone T\.DEF then drop the arrears from initial and current alike/);

  // 14. Leader Reports: people first; the team-by-team list is still there, behind its chip
  assert.match(REP, /S\.foldMain = 'lrteams';\s*\n\s*S\.foldLabel = 'Timu moja moja \/ team by team';/); assert.match(card('reports-leader-reports'), /a team-by-team list sits behind a chip/);

  // 15 to 17. the pin: a second pair only with a guarantor; replaced points are kept (twenty at most); Map opens the history when a point was replaced
  assert.match(CALL, /var hasG = !!\(String\(r\.gName \|\| ''\)\.trim\(\) \|\| String\(r\.gContact \|\| ''\)\.trim\(\)\);/); assert.match(CORE, /const HIST_KEEP = 20, HIST_MIN_M = 5;/);
  assert.match(CALL, /if \(loc\.hist && loc\.hist\.length\)\{ locHistory_\(r\.ref, party\); return; \}\s*\n\s*locOpenMap_\(loc\.lat, loc\.lng, party\);/);
  assert.match(card('calls-pin-location'), /and for the guarantor if there is one/); assert.match(card('calls-pin-location'), /old points are kept/); assert.match(card('calls-pin-location'), /Map opens directions, or a replaced point's history/);

  // 18. Annual Rep: the years run from 2025 to this one
  assert.equal(num(/const FIRST_YEAR = (\d+);/, ANN, 'FIRST_YEAR'), 2025); assert.match(ANN, /for \(let y = Math\.min\(FIRST_YEAR, year\); y <= thisYear; y\+\+\) years\.push\(y\);/);
  assert.match(card('reports-annual-reading'), /for a year from 2025 on \(arrows step it\)/);
});
