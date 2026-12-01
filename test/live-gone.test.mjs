/* HOPE LIVE IS GONE (handbook Part 185).

     "Kill the "hope live thing" better take a monthly strip of performance sales, early col, col and rec at notification bar"   -- the owner, 1 Dec 2026

   HOPE Live was a wall display: a page at /live that asked the call door for six figures every two minutes with a code and no sign-in. This file
   holds the removal together, so that a later change cannot bring a piece of it back without a test saying so:

     - the page and its manifest are deleted, and nothing a person can open (a page, a module, the Android app) offers it or asks its door;
     - the address still answers: /live and /live.html are the launcher (both hosts read these rewrites out of vercel.json);
     - the door's NAME is still answered, with one last answer that reads nothing and is the same for everybody. It has to say `ok`: the old page
       repaints only on `ok` and otherwise keeps its old figures up for ever (tools/browser-checks/live-gone.mjs proves it on the old page itself);
     - nothing about it is left for the open/closed switch, the link rule, a lost phone's rule or the language audit to carry;
     - the six figures themselves are not gone: they are the phone's top strip, which is tested where it always was (test/call.test.mjs). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const walk = (dir, keep, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== '.git' && e.name !== 'build') walk(p, keep, out); }
    else if (keep(p)) out.push(p);
  }
  return out;
};
/** Code without its comments: what runs, and what a page says, not what a note tells of the history. */
const bare = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1').replace(/<!--[\s\S]*?-->/g, '');
const LIVE_WORDS = /HOPE\s+Live|api_widget|live\.html|live\.webmanifest|hopeWidgetCode/i;

const { callApi, CALL_FUNCTIONS, LIVE_GONE } = await import('../api/_lib/call-core.js');

test('the page and its manifest are deleted, and the address is the launcher on both hosts', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'public/live.html')), false, 'public/live.html');
  assert.equal(fs.existsSync(path.join(ROOT, 'public/live.webmanifest')), false, 'public/live.webmanifest');
  assert.equal(fs.existsSync(path.join(ROOT, 'tools/browser-checks/live-widget.mjs')), false, 'the old page\'s own browser check went with it');
  const cfg = JSON.parse(read('vercel.json'));
  const live = cfg.rewrites.filter(r => /live/i.test(r.source) || /live/i.test(r.destination));
  assert.deepEqual(live, [{ source: '/live', destination: '/home.html' }, { source: '/live.html', destination: '/home.html' }], 'an old bookmark, a kiosk and a home-screen shortcut land on the front door');
  assert.equal(cfg.headers.some(h => /webmanifest/.test(h.source)), false, 'no header is set for a manifest that is not served');
  assert.ok(cfg.headers.some(h => /\|live\)$/.test(h.source) && h.headers.some(x => x.key === 'Cache-Control' && /no-cache/.test(x.value))), '/live is never cached: a browser that held the old page asks again');
  assert.ok(fs.existsSync(path.join(ROOT, 'public/home.html')), 'the launcher it now serves is there');
});

test('nothing a person can open offers HOPE Live or asks its door: no page, no module, no script of the site, and nothing in the Android app', () => {
  const pub = walk(path.join(ROOT, 'public'), p => /\.(html|js|json|webmanifest)$/.test(p) && !/pptxgen\.bundle\.js$|tz-regions\.js$/.test(p));
  assert.ok(pub.length >= 20, 'the public files were found: ' + pub.length);
  for (const f of pub) {
    const m = bare(fs.readFileSync(f, 'utf8')).match(LIVE_WORDS);
    assert.equal(m, null, path.relative(ROOT, f) + ' still says ' + (m && m[0]));
  }
  // no link or redirect to /live in anything a page runs
  for (const f of pub) assert.doesNotMatch(bare(fs.readFileSync(f, 'utf8')), /['"`]\/live\b/, path.relative(ROOT, f) + ' still points at /live');
  const droid = walk(path.join(ROOT, 'android'), p => /\.(java|xml|gradle|json)$/.test(p));
  assert.ok(droid.length >= 6, 'the Android sources were found: ' + droid.length);
  for (const f of droid) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /HOPE\s+Live|api_widget|\/live\b/i, path.relative(ROOT, f));
});

test('the door\'s name is still answered, and what it answers is one frozen thing: ok, no figure, no name, the words in both languages', async () => {
  assert.ok(CALL_FUNCTIONS.includes('api_widget'));
  assert.equal(Object.isFrozen(LIVE_GONE), true);
  assert.deepEqual(Object.keys(LIVE_GONE).sort(), ['brand', 'gone', 'ok', 'scope', 'who']);
  assert.equal(LIVE_GONE.ok, true, 'the old page repaints only on ok: anything else leaves its old figures up for ever');
  assert.equal(LIVE_GONE.gone, true);
  assert.equal(LIVE_GONE.who, '', 'the old page prints `who` in front of the scope: nobody is named');
  assert.match(LIVE_GONE.brand, /^HOPE Live imeondolewa \/ removed$/);
  assert.match(LIVE_GONE.scope, /^Fungua HOPE PMO, kichupo cha Presentation\. \/ Open HOPE PMO, the Presentation tab\.$/);
  assert.ok(LIVE_GONE.brand.length <= 40 && LIVE_GONE.scope.length <= 90, 'short enough for the old page\'s header on a phone');
  // through callApi with a database that throws if it is looked at
  let touched = 0;
  const dead = { from() { touched++; throw new Error('read'); }, rpc() { touched++; throw new Error('rpc'); } };
  const a = await callApi(dead, 'api_widget', ['ANY'], Date.UTC(2026, 11, 1, 6));
  assert.deepEqual(a, { ...LIVE_GONE }); assert.notEqual(a, LIVE_GONE, 'a copy, not the frozen object');
  assert.equal(touched, 0);
});

test('the server no longer carries the wall display: no figures for a code with no sign-in, no network address handed to the call door, no switch or link rule at that door', () => {
  const core = bare(read('api/_lib/call-core.js'));
  assert.doesNotMatch(core, /async function widget\b/, 'the function that worked the six figures out for a bare code is gone');
  const fn = core.slice(core.indexOf('async function liveGone_'), core.indexOf('async function liveGone_') + 200);
  assert.match(fn, /^async function liveGone_\(\) \{ return \{ \.\.\.LIVE_GONE \}; \}/, 'the last answer takes no argument and awaits nothing: ' + fn.slice(0, 120));
  assert.match(core, /api_widget: liveGone_,/);
  assert.doesNotMatch(core, /lostSeen\b/, 'nothing at the call door writes a lost phone\'s ask down any more (it was HOPE Live\'s door that did)');
  const route = bare(read('api/call.js'));
  assert.match(route, /return callApi\(db, fn, args, undefined, evidenceOf\(req\)\);/);
  assert.doesNotMatch(route, /requestOrigin|origin:/, 'the route works no network address out for anybody');
  // summaryFor (the six figures) has ONE reader left at this door: the phone's strip
  const readers = (core.match(/\bsummaryFor\(db,/g) || []).length;
  assert.equal(readers, 2, 'summaryFor is defined once and called once (dailySummary): ' + readers);
});

test('the words about it are gone from what people and the helper read: Settings\' two cards and the knowledge card', () => {
  const admin = bare(read('public/mod/admin.js'));
  assert.match(admin, /Everyone with a code can open the portal\.'/);
  assert.match(admin, /The switch button is hidden, and the'\s*\+ ' server refuses the portal\\'s addresses even if somebody types them in directly\.'/);
  assert.match(admin, /A TV that shows the Presentation with a ticked role\\'s code is a browser as well/);
  const cards = read('api/_lib/claudian-cards-data.js');
  assert.doesNotMatch(cards, /HOPE Live/, 'the helper is not told of a screen that does not exist');
  assert.match(cards, /has HOPE Calls only; the portal is hidden and refused even if the address is typed\./);
});

test('the language audit and the documents a new person reads no longer describe it as something that exists', () => {
  assert.doesNotMatch(read('tools/language-audit/surfaces.mjs'), /live\.webmanifest/);
  assert.doesNotMatch(read('tools/language-audit/vocabulary.mjs'), /live\.html|HOPE Live/);
  assert.doesNotMatch(read('tools/language-audit/crawl_pages.mjs'), /live\.html|'\/live'/);
  for (const f of ['START-HERE.md', 'OPERATIONS.md', 'MANIFEST.md']) {
    const s = read(f);
    for (const line of s.split('\n')) {
      if (!/HOPE Live|`\/live`|live\.html|live\.webmanifest/.test(line)) continue;
      assert.match(line, /removed|was removed|Part 185/, f + ' still describes HOPE Live as live: ' + line.slice(0, 140));
    }
  }
  assert.doesNotMatch(read('MANIFEST.md'), /live\.html|live\.webmanifest/, 'the file list names no file that is not there');
});
