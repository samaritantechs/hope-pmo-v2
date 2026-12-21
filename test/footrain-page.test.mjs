/* THE TRAINING TAB, THE PAGE (handbook Part 254) -- the module public/mod/fofeedback.js is RUN here in an empty window against stand-ins for the
   core page's helpers, with the answers the server gives (test/fo-feedback.test.mjs holds that side).

     "The new mafunzo column at calls interface rename it to training, and infact its reducing work intensity - first just take it as navigation
      into the system not on the calling interface"                                                     -- the owner, 19 Dec 2026

   What is held: opening the tab asks the server ONCE and names the handset (the only thing the server reads WHO is sending from); the notes, the
   sender's name and everything else a person wrote is drawn as TEXT; a person with no handset is told why and is offered no form; a send carries the
   category, the message and the note it was about and NEVER a name or a team (the server reads those off the handset); a refused or a failed send keeps
   what was typed and says so; and the page's plain-ES5 promise (the Android app's older web views read it). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'public/mod/fofeedback.js'), 'utf8');
const require = createRequire(import.meta.url);
const CATS = ['Mafunzo / Training', 'Pendekezo / Suggestion', 'Wasiwasi / Concern', 'Nyingine / Other'];   // the server's own four words (api/_lib/fo-feedback.js)

const NOTES = [
  { id: 'n2', title: 'New note', body: 'Line one\nLine two', created_at: '2026-12-10T00:00:00Z' },
  { id: 'n1', title: '<img src=x onerror=alert(1)>', body: '<b>bold</b> & more', created_at: '2026-12-01T00:00:00Z' },
];
const ANSWER = (over) => ({ rows: NOTES, switchedOn: true, note: null, categories: CATS, canSend: true, sendNote: null,
  who: { name: 'AN OFFICER', team: 'KONGOWE' }, ...(over || {}) });

/** The module run in an empty window, with stand-ins for what the core page gives it. `srvAnswers` maps a function name to what the server answers. */
function load(srvAnswers, opts) {
  opts = opts || {};
  const calls = [], toasts = [], scrolled = [];
  const els = {};
  const el = (id, over) => { els[id] = Object.assign({ id, value: '', disabled: false, textContent: '', _hidden: true,
    classList: { toggle: (c, on) => { if (c === 'hide') els[id]._hidden = !!on; }, contains: c => c === 'hide' && els[id]._hidden },
    scrollIntoView: o => scrolled.push([id, o]) }, over || {}); return els[id]; };
  const win = {
    S: { args: {}, filters: {} }, VIEWS: {}, HEAD: '', ONROW: 'unset',
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    allowed: t => !!(opts.holds && opts.holds.indexOf(t) >= 0),
    hcDevice_: () => (opts.device === undefined ? 'dev-1' : opts.device),
    srv: (fn, args) => { calls.push([fn, args]); const a = srvAnswers && srvAnswers[fn];
      if (a instanceof Error) return Promise.reject(a);
      return Promise.resolve(typeof a === 'function' ? a(args) : a); },
    toast: (m, bad) => toasts.push([m, !!bad]),
    document: { getElementById: id => els[id] || null },
  };
  vm.createContext(win);
  vm.runInContext(SRC, win);
  return { win, calls, toasts, scrolled, els, el };
}
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));

test('THE MODULE IS PLAIN ES5 (the Android app\'s older web views read it) and defines the Training view beside the register\'s', () => {
  require('acorn').parse(SRC, { ecmaVersion: 5 });
  const { win } = load({});
  assert.equal(typeof win.VIEWS.footrain, 'function');
  assert.equal(typeof win.VIEWS.fofeedback, 'function', 'the leadership register is in the same module and is unchanged');
});

test('OPENING THE TAB ASKS THE SERVER ONCE and names the handset; a card for each note, newest first as the server sent them, then the form with the sender\'s name and team', async () => {
  const { win, calls } = load({ foTraining: ANSWER() });
  await win.VIEWS.footrain();
  assert.equal(calls.length, 1, 'one request');
  assert.deepEqual(J(calls[0]), ['foTraining', { dev: 'dev-1' }], 'it names the handset and nothing else: not a team, not a name');
  const h = win.HEAD;
  assert.ok(h.indexOf('New note') < h.indexOf('&lt;img'), 'the notes stand in the order the server sent them');
  assert.equal((h.match(/Toa maoni kuhusu hili/g) || []).length, 2, 'a button on each note');
  assert.ok(/AN OFFICER/.test(h) && /KONGOWE/.test(h), 'the form says whose it is');
  for (const c of CATS) assert.ok(h.indexOf('<option value="' + c + '">') >= 0, 'the category ' + c);
  assert.ok(/id="ftnMessage"/.test(h) && /id="ftnSend"/.test(h) && /id="ftnCategory"/.test(h));
  assert.equal(win.S.rows.length, 0); assert.equal(win.S.cols.length, 0);
  assert.equal(win.ONROW, null, 'a head-only screen: no table, no row click');
  assert.equal(win.S.tail, ''); assert.equal(win.S.foot, '');
  assert.equal(win.S.ftn.chosen, null);
});

test('EVERYTHING A PERSON WROTE IS DRAWN AS TEXT: a note\'s title and body, the sender\'s name and the server\'s words', async () => {
  const { win } = load({ foTraining: ANSWER({ who: { name: '<script>x</script>', team: 'T&C' } }) });
  await win.VIEWS.footrain();
  const h = win.HEAD;
  assert.ok(!/<img src=x/.test(h) && !/<script>/.test(h) && !/<b>bold<\/b>/.test(h), 'no markup of anybody\'s survives');
  assert.ok(/&lt;img src=x onerror=alert\(1\)&gt;/.test(h) && /&lt;script&gt;x&lt;\/script&gt;/.test(h) && /T&amp;C/.test(h));
  const bad = load({ foTraining: ANSWER({ canSend: false, who: null, sendNote: '<i>open HOPE Calls</i>' }) });
  await bad.win.VIEWS.footrain();
  assert.ok(!/<i>open/.test(bad.win.HEAD) && /&lt;i&gt;open HOPE Calls&lt;\/i&gt;/.test(bad.win.HEAD));
});

test('a note\'s button carries the note\'s id as a quoted string the attribute cannot break out of, even for an odd id', async () => {
  const { win } = load({ foTraining: ANSWER({ rows: [{ id: 'a"b\'c', title: 't', body: 'b' }] }) });
  await win.VIEWS.footrain();
  const m = /onclick="ftnAbout_\(([^"]*)\)"/.exec(win.HEAD);
  assert.ok(m, 'the handler is one attribute');
  const arg = m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  assert.equal(JSON.parse(arg), 'a"b\'c', 'and the id round-trips');
});

test('A PERSON WITH NO HANDSET (or one the server will not name) is told why and offered NO form; the notes still stand', async () => {
  const { win } = load({ foTraining: ANSWER({ canSend: false, who: null, sendNote: 'Maoni hutumwa na afisa kutoka kwenye simu yake iliyosajiliwa. / Feedback is sent by a field officer from their registered phone.' }) }, { device: '' });
  await win.VIEWS.footrain();
  const h = win.HEAD;
  assert.ok(/Feedback is sent by a field officer from their registered phone/.test(h));
  assert.ok(!/id="ftnMessage"|id="ftnSend"|id="ftnCategory"/.test(h), 'no form without a sender');
  assert.ok(/New note/.test(h), 'the notes are for whoever holds the tab');
});

test('not switched on yet (db/RUN-ME-110): a friendly line for everybody, the file named in red only for a person who can open Settings; an empty list says so', async () => {
  const off = ANSWER({ rows: [], switchedOn: false, note: 'Run db/RUN-ME-110-fo-training-and-feedback.sql first.' });
  const a = load({ foTraining: off });
  await a.win.VIEWS.footrain();
  assert.ok(/Training has not been posted by the office yet/.test(a.win.HEAD));
  assert.ok(!/RUN-ME-110/.test(a.win.HEAD), 'an officer is not shown a file name');
  const b = load({ foTraining: off }, { holds: ['settings'] });
  await b.win.VIEWS.footrain();
  assert.ok(/RUN-ME-110/.test(b.win.HEAD), 'the admin is told which file');
  const none = load({ foTraining: ANSWER({ rows: [] }) });
  await none.win.VIEWS.footrain();
  assert.ok(/No training notes right now/.test(none.win.HEAD));
  assert.ok(!/has not been posted/.test(none.win.HEAD), 'a switched-on but empty list is not "not posted"');
});

test('ftnAbout_: a press on a note chooses it (its title shown, the form scrolled into view); clear, an unknown id and null choose nothing', async () => {
  const t = load({ foTraining: ANSWER() });
  await t.win.VIEWS.footrain();
  const about = t.el('ftnAbout'), title = t.el('ftnAboutTitle'); t.el('ftnFormCard');
  t.win.ftnAbout_('n2');
  assert.deepEqual(J(t.win.S.ftn.chosen), { id: 'n2', title: 'New note' });
  assert.equal(title.textContent, 'New note', 'the title is set as text, never as markup');
  assert.equal(about._hidden, false, 'shown');
  assert.equal(t.scrolled.length, 1, 'the form is brought into view');
  t.win.ftnAbout_(null);
  assert.equal(t.win.S.ftn.chosen, null);
  assert.equal(about._hidden, true);
  t.win.ftnAbout_('no such note');
  assert.equal(t.win.S.ftn.chosen, null);
  t.win.ftnAbout_('n1');
  assert.equal(title.textContent, '<img src=x onerror=alert(1)>', 'textContent: a title with markup is shown as the characters it is');
});

test('ftnAbout_ before the tab was ever opened does not throw (a stale button, a page restored from memory)', () => {
  const t = load({});
  assert.doesNotThrow(() => t.win.ftnAbout_('n1'));
  assert.equal(t.win.S.ftn.chosen, null);
});

test('SEND: an empty message is told at once and asks the server nothing; a message goes with the category, the note it was about and the handset, and NEVER a name or a team', async () => {
  const t = load({ foTraining: ANSWER(), foFeedbackSend: { ok: true, stored: true } });
  await t.win.VIEWS.footrain();
  const msg = t.el('ftnMessage'), cat = t.el('ftnCategory'), btn = t.el('ftnSend'); t.el('ftnAbout'); t.el('ftnAboutTitle');
  msg.value = '   ';
  t.win.ftnSend_();
  assert.deepEqual(t.toasts, [['Andika ujumbe. / Type a message.', true]]);
  assert.equal(t.calls.filter(c => c[0] === 'foFeedbackSend').length, 0, 'nothing asked');
  assert.equal(btn.disabled, false);

  t.win.ftnAbout_('n2');
  msg.value = 'The app is slow'; cat.value = 'Wasiwasi / Concern';
  t.win.ftnSend_();
  assert.equal(btn.disabled, true, 'the button is off while it is sending (a second press is not a second row)');
  const sent = t.calls.filter(c => c[0] === 'foFeedbackSend');
  assert.equal(sent.length, 1);
  assert.deepEqual(J(sent[0][1]), { dev: 'dev-1', category: 'Wasiwasi / Concern', message: 'The app is slow', trainingId: 'n2' });
  assert.deepEqual(Object.keys(J(sent[0][1])).sort(), ['category', 'dev', 'message', 'trainingId'], 'who is sending is the server\'s to read, never the form\'s to say');
  await new Promise(r => setTimeout(r, 0));
  assert.equal(btn.disabled, false);
  assert.equal(msg.value, '', 'a sent message is cleared');
  assert.equal(t.win.S.ftn.chosen, null, 'and so is the note it was about');
  assert.deepEqual(t.toasts[t.toasts.length - 1], ['Asante, maoni yamepokelewa. / Thank you, your feedback was received.', false]);
});

test('SEND with no note chosen sends no trainingId; a refused or failed send keeps what was typed, turns the button back on and says so', async () => {
  const plain = load({ foTraining: ANSWER(), foFeedbackSend: { ok: true, stored: true } });
  await plain.win.VIEWS.footrain();
  plain.el('ftnMessage').value = 'hello'; plain.el('ftnCategory').value = ''; plain.el('ftnSend'); plain.el('ftnAbout'); plain.el('ftnAboutTitle');
  plain.win.ftnSend_();
  assert.equal(plain.calls.filter(c => c[0] === 'foFeedbackSend')[0][1].trainingId, undefined);

  const mig = load({ foTraining: ANSWER(), foFeedbackSend: { ok: true, stored: false, pending: 'MIGRATION' } });
  await mig.win.VIEWS.footrain();
  const m1 = mig.el('ftnMessage'); mig.el('ftnCategory'); const b1 = mig.el('ftnSend'); mig.el('ftnAbout'); mig.el('ftnAboutTitle');
  m1.value = 'keep me';
  mig.win.ftnSend_();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(m1.value, 'keep me', 'not stored: the text is kept');
  assert.equal(b1.disabled, false);
  assert.equal(mig.toasts[mig.toasts.length - 1][1], true, 'and said in red');

  const bad = load({ foTraining: ANSWER(), foFeedbackSend: Object.assign(new Error('Simu hii ni ya timu nyingine. / This phone belongs to another team.'), { status: 400 }) });
  await bad.win.VIEWS.footrain();
  const m2 = bad.el('ftnMessage'); bad.el('ftnCategory'); const b2 = bad.el('ftnSend'); bad.el('ftnAbout'); bad.el('ftnAboutTitle');
  m2.value = 'keep me too';
  bad.win.ftnSend_();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(m2.value, 'keep me too');
  assert.equal(b2.disabled, false, 'a refusal never leaves the button dead');
  const last = bad.toasts[bad.toasts.length - 1];
  assert.equal(last[1], true);
  assert.ok(/NOT sent/.test(last[0]) && /another team/.test(last[0]), 'the server\'s own words are shown with it');
});

test('THE CORE PAGE WIRES THE TAB (handbook Part 254): the nav entry is a management tab named Training, in the sidebar order just before FO Feedbacks, loaded from the register\'s module; the read is a remembered read and the send is not; the admin has it from the start', () => {
  const app = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
  const auth = fs.readFileSync(path.join(ROOT, 'api/_lib/auth.js'), 'utf8');
  assert.ok(/\{ id:'footrain',\s+div:'mgmt',\s+label:'Training'/.test(app), 'a management tab with the English name the owner gave it');
  assert.ok(/'hopeadmin', 'footrain', 'fofeedback'/.test((app.match(/var MGMT_ORDER = \[[\s\S]*?\];/) || [''])[0]), 'in the sidebar, just before FO Feedbacks');
  assert.ok(/footrain:'fofeedback'/.test((app.match(/var MOD_OF = \{[\s\S]*?\};/) || [''])[0]), 'its code is the register\'s module (one file for the two halves)');
  const reads = (app.match(/var READ_FNS = \{[\s\S]*?\};/) || [''])[0];
  assert.ok(/\bfoTraining:1\b/.test(reads), 'foTraining is a READ the page may remember (a read not named wipes every remembered screen at each use)');
  assert.ok(!/foFeedbackSend/.test(reads), 'and the send is a write: never remembered');
  const extra = (auth.match(/export const EXTRA_TABS = \[[\s\S]*?\];/) || [''])[0];
  assert.ok(/'footrain'/.test(extra), 'the admin holds the tab from the start and Roles & access can tick it for a role (the one list both read)');
});

test('the page of the Training screen asks for nothing on its own: the function names it calls are exactly the two the server registers', () => {
  const names = [...SRC.matchAll(/srv\('([A-Za-z]+)'/g)].map(m => m[1]);
  assert.ok(names.includes('foTraining') && names.includes('foFeedbackSend'));
  const training = SRC.slice(SRC.indexOf('function ftnNoteHtml_'));
  assert.deepEqual([...new Set([...training.matchAll(/srv\('([A-Za-z]+)'/g)].map(m => m[1]))].sort(), ['foFeedbackSend', 'foTraining']);
});
