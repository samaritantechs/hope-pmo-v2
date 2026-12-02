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
  const noNote = ADMIN_TABS.filter(t => !TAB_NOTES[t]);
  assert.deepEqual(noNote, [], 'screens the helper has no one-line note for: add them to TAB_NOTES in api/_lib/claudian-knowledge.js and their words to TAB_KEYS');
  const named = new Set(K.CARDS.flatMap(c => c.tabs));
  const noCard = ADMIN_TABS.filter(t => !named.has(t));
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
  // the announcement: 500 characters, a picture under 600 KB
  assert.equal(num(/const ANNOUNCE_MAX_TEXT = (\d+);/, PORTAL, 'ANNOUNCE_MAX_TEXT'), 500); assert.match(card('admin-announcement'), /up to 500 characters/);
  assert.equal(num(/const ANNOUNCE_MAX_IMAGE = (\d+) \* 1024;/, PORTAL, 'ANNOUNCE_MAX_IMAGE'), 600); assert.match(card('admin-announcement'), /picture under 600 KB/);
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
