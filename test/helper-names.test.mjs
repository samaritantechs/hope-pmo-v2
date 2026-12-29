// THE HELPER NAMES THINGS AS THE ASKER'S SCREEN DOES (handbook Part 348). The screens speak one language at a time (the owner, 28 Dec 2026: "i shouldnt see mixed
// language nomore"), so a screen, a button or a list has an English name and, where the two differ, a Swahili one. The helper's notes, cards, figure lines and ready
// answers use the English names; its Swahili ready answers use the Swahili ones; and a Swahili question to the model is given the Swahili names beside them. Every name
// here is asked of the screens' own language switch, so a label that is renamed on a screen fails this test until the helper says the new one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadCutter, blockIn, CALLS_TARGET, ROOT } from '../tools/language-cut/build.mjs';
import * as KN from '../api/_lib/claudian-knowledge.js';
import { CARDS } from '../api/_lib/claudian-cards-data.js';
import { FAQ } from '../api/_lib/claudian-faq.js';
import { fakeDb } from './fake-db.mjs';

delete process.env.ANTHROPIC_API_KEY;
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const C = await import('../api/_lib/claudian.js');

const LX = loadCutter();                                                    // the portal's switch
const CX = loadCutter(blockIn(fs.readFileSync(CALLS_TARGET, 'utf8')));      // the phone's switch
const has = (text, name) => new RegExp('(?<![A-Za-z0-9])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9])').test(text);

/* a name is the screens' own when one of the two switches shows it: a word drawn alone, a label written as a pair, or one the page joins to a mark */
const COMPOSED = { Summary: ['▾ Summary', '▾ Muhtasari'] };
const shows = (cut, en, sw) => (cut.cut(sw, 'en') === en && cut.cut(sw, 'sw') === sw)
  || [sw + ' / ' + en, en + ' / ' + sw].some(p => cut.cut(p, 'en') === en && cut.cut(p, 'sw') === sw)
  || (!!COMPOSED[en] && cut.cut(COMPOSED[en][1], 'en') === COMPOSED[en][0]);

test('EVERY SWAHILI NAME THE HELPER GIVES IS WHAT A SCREEN SHOWS, beside the English it shows', () => {
  const made = Object.entries(KN.SW_NAMES).filter(([en, sw]) => !shows(LX, en, sw) && !shows(CX, en, sw));
  assert.deepEqual(made, [], 'a name no screen shows: ' + JSON.stringify(made));
});

test('THE SCREEN NOTES NAME EACH TAB AS THE MENU DOES: its English name, and SW_NAMES where the Swahili menu reads something else', () => {
  const app = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
  const nav = new Map();
  for (const m of app.matchAll(/\{ ?id:'([a-z0-9_]+)',[^{}]*?label:'((?:[^'\\]|\\.)*)'/g)) if (!nav.has(m[1])) nav.set(m[1], m[2].replace(/\\'/g, "'"));
  const unnamed = [];
  for (const [id, [label]] of Object.entries(KN.TAB_NOTES)) {
    const l = nav.get(id);
    if (!l) { unnamed.push(id); continue; }
    assert.equal(LX.cut(l, 'en'), label, id + ': the English menu reads ' + LX.cut(l, 'en'));
    assert.equal(LX.cut(l, 'sw'), KN.SW_NAMES[label] || label, id + ': the Swahili menu reads ' + LX.cut(l, 'sw'));
  }
  assert.deepEqual(unnamed, ['advfinal'], 'only the finalize gate has no menu entry');
});

test('NO ENGLISH TEXT OF THE HELPER USES A SWAHILI NAME THE ENGLISH SCREEN DOES NOT SHOW, and no Swahili ready answer uses an English one that has a Swahili name', () => {
  // words both switches keep in both languages (Majaribio, Iliyonasia and the like) are the screens' own English too
  const kept = sw => LX.cut(sw, 'en') === sw || CX.cut(sw, 'en') === sw;
  const swahili = [...new Set(Object.values(KN.SW_NAMES))].filter(sw => !kept(sw));
  const english = [...CARDS.map(c => [c.id, c.text]), ...FAQ.map(e => [e.id, e.en.q + ' ' + e.en.a]),
    ...Object.entries(KN.TAB_NOTES).map(([id, t]) => ['note ' + id, t.join(' ')]), ['front', KN.SYSTEM_PROMPT], ['phone note', KN.CALL_NOTES]];
  const bad = english.flatMap(([id, text]) => swahili.filter(w => has(text, w)).map(w => id + ': ' + w));
  assert.deepEqual(bad, []);
  const badSw = FAQ.flatMap(e => KN.swNames(e.sw.q + ' ' + e.sw.a).map(([en]) => e.id + ': ' + en));
  assert.deepEqual(badSw, []);
});

test('THE NAMES ARE FOUND WHOLE, longest first, and a name that is the same on both screens is left alone', () => {
  const found = KN.swNames('Open Accommodation report, then the HOPE Calls Report tab: Calls, Dials; Fair or Good. Exp.Def Report. Finance summary; press Finalize').map(p => p[0]);
  assert.deepEqual([...found].sort(), ['Accommodation report', 'Calls', 'Dials', 'Fair', 'Finalize', 'Finance summary', 'Good', 'Report']);
  assert.deepEqual(KN.swNames('HOPE Calls, Call Reports, Weekly Report, Customer Service, https://example.invalid/HOPE-Calls.apk'), []);
});

test('A SWAHILI QUESTION IS GIVEN THE SWAHILI NAMES of what its context names; an English one is not', async () => {
  const who = C.portalSubject({ code: 'CODE-1', name: 'SOME CLERK', role: 'HR', teams: ['TEAM B'], tabs: ['advreq', 'leavereq'] });
  const cfg = await C.loadCfg(fakeDb({ settings: [] }), Date.parse('2026-12-29T09:00:00Z'));
  const ask = lang => C.buildContext(who, 'how do I ask for leave', lang, cfg, null, null, Date.parse('2026-12-29T09:00:00Z'), [], null, null);
  const sw = ask('sw'), en = ask('en');
  assert.match(sw, /NAMES on this person's Swahili screen[^\n]*Leave request = Omba likizo/);
  assert.match(sw, /Advance request = Omba advance/);
  assert.ok(!/NAMES on this person/.test(en), 'no Swahili names for an English answer');
  assert.match(KN.SYSTEM_PROMPT, /in Swahili by the name NAMES in CONTEXT gives, else by its English name\. Never give both names\./);
});
