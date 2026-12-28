/* ONE LANGUAGE AT A TIME, HELD ON WHAT A LIST REALLY HANDS THE LIST CARD (handbook Part 338).
 *
 * test/language-standard.test.mjs holds the tables and the core page. This holds a SCREEN, and it is shared by the tests of the screens that have been
 * brought over. Everything a list hands the list card as words is collected once with the page in English and once in Swahili: each heading, each cell a
 * column works out by itself (`get`), the line under the list and the control on the list's title line. The two collections must differ by the tables and
 * by nothing else:
 *
 *   - no piece joins two languages (" / ");
 *   - a piece that is a phrase of the tables reads as that phrase's Swahili after the switch (with the same figures in it);
 *   - a piece that is not a phrase of the tables is data (a name, a role, a figure, a level's own word) and reads the same in both, and it is never some
 *     phrase's Swahili written in for both languages.
 *
 * A phrase asked of t() that NO table knows looks like data here (it reads the same in both): the standard's own test reads every t('...') for that.
 *
 * Why it exists: on the day the lists were brought over, a deliberate mistake that put one cell's word and one line under a list back in two languages was
 * seen by no test. The pins on single headings could not see it; a comparison of the two drawings does, for every heading, cell and line at once. */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readTables } from '../tools/language-audit/tables.mjs';

const TB = readTables(fileURLToPath(new URL('..', import.meta.url)));
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = s => (s.match(/\{\w+\}/g) || []).map(x => x.slice(1, -1));
/** A phrase as a pattern: what the system fills in ({n}) is anything. */
const pattern = s => new RegExp('^' + s.split(/(\{\w+\})/).map(p => (/^\{\w+\}$/.test(p) ? '(.+?)' : rx(p))).join('') + '$');
const fill = (s, ns, vals) => s.replace(/\{(\w+)\}/g, (m, n) => (ns.indexOf(n) < 0 ? m : vals[ns.indexOf(n)]));
const PHRASES = TB.entries.map(e => ({ en: e.en, sw: e.sw, enRe: pattern(e.en), swRe: pattern(e.sw) }));

/** Every Swahili the tables give an English text (a phrase with figures in it keeps them). */
export function swahiliOf(text) {
  const out = new Set();
  for (const p of PHRASES) { const m = p.enRe.exec(text); if (m) out.add(fill(p.sw, names(p.en), m.slice(1))); }
  return out;
}
/** Every English phrase whose Swahili a text is. */
export function englishOf(text) {
  const out = new Set();
  for (const p of PHRASES) { const m = p.swRe.exec(text); if (m) out.add(fill(p.en, names(p.sw), m.slice(1))); }
  return out;
}

/** What a screen has handed the list card as words, in the language the page is in NOW. `extra` are rows made up to reach every word a cell can say
    (a status nobody of the fixture has): every column that works its cell out is asked about them too. */
export function listWords(S, extra = []) {
  const out = [], rows = [...(S.rows || []), ...extra];
  for (const c of S.cols || []) {
    out.push({ what: 'the heading of "' + c.key + '"', text: c.label });
    if (typeof c.get !== 'function') continue;
    rows.forEach((r, i) => { let v; try { v = c.get(r); } catch (e) { v = ''; } out.push({ what: 'the "' + c.key + '" cell of row ' + (i + 1), text: v }); });
  }
  out.push({ what: 'the line under the list', text: S.foot });
  out.push({ what: 'the control on the title line', text: S.listHead });
  return out;
}

const pieces = text => String(text == null ? '' : text).split(/<[^>]*>| \u00b7 /).map(s => s.trim()).filter(Boolean);
const COUNT = / \((\d[\d,]*)\)$/;   // "MANAGER (2)", "All roles (6)": the count a control prints after a word

/** Holds the two collections to the rule above; answers how many pieces the switch really changed (so that a caller can see the comparison was not empty). */
export function oneLanguage(enWords, swWords, label) {
  assert.equal(enWords.length, swWords.length, label + ': the same things are drawn in both languages');
  let changed = 0;
  enWords.forEach((a, i) => {
    const b = swWords[i];
    assert.equal(a.what, b.what, label + ': the same thing in the same place');
    const pa = pieces(a.text), pb = pieces(b.text);
    assert.equal(pa.length, pb.length, label + ', ' + a.what + ': as many pieces in one language as in the other: ' + JSON.stringify([a.text, b.text]));
    pa.forEach((en, j) => {
      let sw = pb[j];
      const where = ' (' + label + ', ' + a.what + ': ' + JSON.stringify(en) + ' and ' + JSON.stringify(sw) + ')';
      assert.ok(!/ \/ /.test(en) && !/ \/ /.test(sw), 'two languages are joined in one piece' + where);
      const ca = COUNT.exec(en), cb = COUNT.exec(sw);
      if (ca && cb && ca[1] === cb[1]) { en = en.slice(0, ca.index); sw = sw.slice(0, cb.index); }
      const want = swahiliOf(en);
      if (want.size) {
        assert.ok(want.has(sw), 'a phrase of the tables reads as its Swahili after the switch: ' + JSON.stringify([...want]) + where);
        if (sw !== en) changed++;
        return;
      }
      assert.equal(sw, en, 'what is not a phrase of the tables is data, and data reads the same in both languages' + where);
      assert.deepEqual([...englishOf(en)].filter(x => x !== en), [], 'a phrase\'s Swahili is drawn in the English view' + where);
    });
  });
  return changed;
}
