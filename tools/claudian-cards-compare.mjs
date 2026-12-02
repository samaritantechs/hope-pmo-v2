/* COMPARE WHAT THE CARD PICKER SENDS, BEFORE AND AFTER A CHANGE TO THE CARDS (handbook Part 196; the protocol of Parts 163 and 187).

     node tools/claudian-cards-compare.mjs [--baseline <earlier api/_lib/claudian-cards-data.js>] [<module that exports NEW (cards to add), optionally REMOVE (ids) and EDIT ({ id: { addKeys } })>] [--new] [--show 40]
     With --baseline the cards BEFORE are that file's and the cards AFTER are the repository's own (plus the module's, if one is given): `git show main:api/_lib/claudian-cards-data.js > /tmp/before.js`.

   Adding cards changes the weight of every key two cards share (a key's weight is ln(1 + N / df) / ln(1 + N)), so a change that is right for its own questions can quietly
   change the answer to somebody else's. This runs EVERY question of the two fixtures (the independent suite, the cards' own questions, the ready answers' questions, the
   questions nothing covers and the ones that are not about HOPE) through the real picker for six kinds of person, once with the cards as they are in the repository and once
   with the cards of the module added, and prints each question whose picked cards differ. Read every line: a question about the new cards' own subject that now finds
   one is the point; anything else that moved is a key that is too loose (or a weight that moved) and is put right before the change ships. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const K = await import(pathToFileURL(path.join(ROOT, 'api/_lib/claudian-cards.js')).href);
const arg = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null;
const basePath = arg('--baseline');   // a copy of an earlier api/_lib/claudian-cards-data.js (git show <ref>:api/_lib/claudian-cards-data.js > file)
const modPath = process.argv.slice(2).find((a, i, all) => !a.startsWith('--') && (i === 0 || all[i - 1] !== '--baseline' && all[i - 1] !== '--show'));
if (!basePath && !modPath) { console.error('usage: node tools/claudian-cards-compare.mjs [--baseline <old cards-data.js>] [<module exporting NEW / REMOVE / EDIT>] [--new] [--show N]'); process.exit(2); }
const { NEW = [], REMOVE = [], EDIT = {} } = modPath ? await import(pathToFileURL(path.resolve(modPath)).href) : {};
const showN = process.argv.includes('--show') ? Number(process.argv[process.argv.indexOf('--show') + 1]) || 40 : 40;

const FX = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/claudian-cards-questions.json'), 'utf8'));
const FAQ = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/claudian-faq-questions.json'), 'utf8'));
const questions = new Set();
for (const r of FX.suite) questions.add(r.q);
for (const qs of Object.values(FX.own)) for (const q of qs) questions.add(q);
const addAll = v => { if (typeof v === 'string') questions.add(v); else if (Array.isArray(v)) v.forEach(addAll); else if (v && typeof v === 'object') Object.values(v).forEach(addAll); };
addAll(FAQ.entries); addAll(FAQ.uncovered); addAll(FAQ.offtopic);

const LEADER_TABS = ['dashboard', 'defexp', 'expdfrep', 'weekly', 'reports', 'assignments', 'followup', 'promises', 'calls', 'perf', 'fureport', 'expected', 'apps', 'commission', 'bonusplan', 'checklist', 'advreq', 'leavereq', 'impreq', 'par'];
const HR_TABS = ['advreq', 'advappr', 'advrep', 'advfinal', 'advstaff', 'leavereq', 'leaveappr', 'leaverep', 'impreq', 'impappr', 'imprep', 'devlock', 'devunlock'];
const PERSONAS = {
  admin: { source: 'portal', allTabs: true, tabs: [], leader: false },
  portalLeader: { source: 'portal', allTabs: false, tabs: LEADER_TABS, leader: false },
  hr: { source: 'portal', allTabs: false, tabs: HR_TABS, leader: false },
  lawyer: { source: 'portal', allTabs: false, tabs: ['legal', 'dashboard'], leader: false },
  phoneLeader: { source: 'call', allTabs: false, tabs: [], leader: true },
  phoneOfficer: { source: 'call', allTabs: false, tabs: [], leader: false },
};
const before = basePath ? (await import(pathToFileURL(path.resolve(basePath)).href)).CARDS : K.CARDS;
const removed = new Set(REMOVE);
const edited = c => EDIT[c.id] ? { ...c, keys: c.keys.concat((EDIT[c.id].addKeys || []).filter(k => !c.keys.includes(k))) } : c;
const after = (basePath ? K.CARDS : before).filter(c => !removed.has(c.id)).map(edited).concat(NEW);
const beforeIds = new Set(before.map(c => c.id));
const newIds = new Set(after.filter(c => !beforeIds.has(c.id)).map(c => c.id));
// The new cards' OWN questions are about the new cards by construction (the before-cards cannot answer them): they are left out of the changed-pairs count, which is
// the measure of what the new cards did to everybody ELSE's questions, and are read in the LABELLED lines below.
for (const [id, qs] of Object.entries(FX.own)) if (!beforeIds.has(id)) for (const q of qs) questions.delete(q);
const ids = (cards, subject, q) => K.pickFrom(cards, subject, q).map(c => c.id);

let total = 0, changed = 0, gained = 0, lost = 0, other = 0;
const lines = [];
const byPersona = {};
for (const [pn, subject] of Object.entries(PERSONAS)) {
  byPersona[pn] = { changed: 0, toNew: 0, other: 0 };
  for (const q of questions) {
    total++;
    const a = ids(before, subject, q), b = ids(after, subject, q);
    if (a.join('|') === b.join('|')) continue;
    changed++; byPersona[pn].changed++;
    const touchesNew = b.some(id => newIds.has(id)) || a.some(id => removed.has(id));
    const onlyNewAdded = a.every(id => b.includes(id));
    if (touchesNew) { byPersona[pn].toNew++; gained++; if (!onlyNewAdded) lost++; } else { byPersona[pn].other++; other++; }
    lines.push({ pn, q, a, b, touchesNew, onlyNewAdded });
  }
}
console.log('questions', questions.size, 'x personas', Object.keys(PERSONAS).length, '=', total, 'pairs; cards before', before.length, 'after', after.length);
console.log('pairs whose picked cards differ:', changed, '| a new card is involved:', gained, '(of which an old card was pushed out:', lost + ')', '| NO new card involved (a weight moved):', other);
console.log(JSON.stringify(byPersona));
if (process.argv.includes('--new')) { const seen = new Set(); console.log('\n--- questions that now find a new card (first persona that does):'); for (const l of lines.filter(l => l.touchesNew)) { if (seen.has(l.q)) continue; seen.add(l.q); console.log(JSON.stringify(l.q).slice(0, 100).padEnd(102), l.pn.padEnd(12), l.b.filter(id => newIds.has(id)).join(', ')); } }
const sel = lines.filter(l => !l.touchesNew).concat(lines.filter(l => l.touchesNew && !l.onlyNewAdded));
console.log('\n--- changes that need reading (a weight moved, or an old card was pushed out):', sel.length);
for (const l of sel.slice(0, showN)) console.log(l.pn.padEnd(12), JSON.stringify(l.q).slice(0, 90), '\n    before:', l.a.join(', ') || '-', '\n    after :', l.b.join(', ') || '-');

/* THE LABELLED QUESTIONS, BEFORE AND AFTER: the independent suite (the judges' best card for each) and each card's own questions. A question whose card was found
   and is not any more is a REGRESSION and is listed; the totals are what test/claudian-cards-retrieval.test.mjs holds as floors. */
const subjectOf = (group, q) => group === 'officers' ? PERSONAS.phoneOfficer : group === 'leaders' ? (q.phone ? PERSONAS.phoneLeader : PERSONAS.portalLeader) : PERSONAS.admin;
const oldIds = new Set(before.map(c => c.id)), cardOf = new Map(after.map(c => [c.id, c]));
let sJudged = 0, sBefore = 0, sAfter = 0; const sReg = [], sGain = [];
for (const r of FX.suite) {
  if (!r.best || r.gap || !cardOf.has(r.best)) continue;
  sJudged++;
  const subj = subjectOf(r.group, r);
  const a = oldIds.has(r.best) && ids(before, subj, r.q).includes(r.best), b = ids(after, subj, r.q).includes(r.best);
  if (a) sBefore++; if (b) sAfter++;
  if (a && !b) sReg.push(r.q); if (!a && b) sGain.push(r.q);
}
let oBefore = 0, oAfter = 0, oN = 0, wBefore = 0, wAfter = 0; const oReg = [];
for (const [id, qs] of Object.entries(FX.own)) {
  const c = cardOf.get(id); if (!c) continue;
  const subj = c.where === 'phone' ? PERSONAS.phoneLeader : PERSONAS.admin;
  for (const q of qs) {
    oN++;
    const a = ids(before, subj, q), b = ids(after, subj, q);
    if (a.includes(id)) oBefore++; if (b.includes(id)) oAfter++;
    if (a.length && a[0] !== id) wBefore++; if (b.length && b[0] !== id) wAfter++;
    if (a.includes(id) && !b.includes(id)) oReg.push(id + ': ' + q);
  }
}
console.log('\n--- LABELLED: independent suite, judged', sJudged, '| its card found before', sBefore, 'after', sAfter, '| lost', sReg.length, 'gained', sGain.length);
for (const q of sReg) console.log('   LOST  ', JSON.stringify(q).slice(0, 110));
console.log('--- LABELLED: the cards\' own questions', oN, '| found before', oBefore, 'after', oAfter, '| another card put first before', wBefore, 'after', wAfter, '| lost', oReg.length);
for (const q of oReg.slice(0, 30)) console.log('   LOST  ', q.slice(0, 120));
