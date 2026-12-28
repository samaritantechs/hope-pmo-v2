// A COLUMN THAT LISTS A PERSON'S TEAMS IS THE LAST COLUMN OF ITS TABLE (handbook Part 326).
//   "I hustle alot to scroll right the (Misimbo ya kuingia / Access codes) table list, please take the teams column list last after edit button"
//   "evrn the Orodha / List of teams at hope admin should go last as of user managerment for the same reson - and anywhere else that sounds
//    similar since some staff have 20 teams and its so vast"                                                    -- the owner, 26 Dec 2026
// A leader's code can hold twenty teams. Printed in the middle of a table, that list pushes every figure and every button after it off the
// right edge of the screen. So the list stands LAST, in every table that prints one; a COUNT of teams (a number) is not a list and stays
// where it is.
//
// Each table is held where its own page test runs it: the Access codes card (test/access-role-sorter.test.mjs), HOPE Admin's list and its
// Performance watch (test/watch-page.test.mjs), the weekly bonus screens and their Excel (test/bonus-page.test.mjs), the Points report
// (test/points-page.test.mjs), the Hope Ai tab (test/hopeai-page.test.mjs) and the weekly report's boards by leader
// (test/weekly-role-boards.test.mjs). This file holds the three that have no page test of their own (the Annual report's leaders, the
// Leader Reports boards, the Officer locations list) and SWEEPS every page for a list of teams that is not the last column of its table,
// so that a table built tomorrow follows the rule without anybody remembering it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const MODS = fs.readdirSync(new URL('../public/mod/', import.meta.url)).filter(f => /\.js$/.test(f)).sort().map(f => 'public/mod/' + f);
const PAGES = fs.readdirSync(new URL('../public/', import.meta.url)).filter(f => /\.html$/.test(f)).sort().map(f => 'public/' + f);
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;,(])\/\/[^\n]*/g, '$1');

test('THE SWEEP: in every page and module, a column that lists a person\'s teams (teams as text, teamList, place) closes its column list: nothing is drawn after it', () => {
  const found = [];
  for (const file of [...PAGES, ...MODS]) {
    const src = stripComments(read(file));
    // col('teams', 'label') with two arguments is a list (text); with a third argument ('num') it is a count and is not matched here.
    // The label is a quoted text, or the same asked of the core's language helper, t('Teams') (handbook Part 338: a screen brought to one language at a time).
    for (const m of src.matchAll(/col\('(teams|teamList|place)',\s*(?:'[^']*'|t\('[^']*'\))\)\s*([^\s])/g)) {
      found.push(file + ': ' + m[1]);
      assert.ok(m[2] === ']' || m[2] === ')', file + ': the column "' + m[1] + '" is followed by another column (' + JSON.stringify(src.substr(m.index, 90)) + '). '
        + 'A list of a person\'s teams is the LAST column of its table: the owner\'s order of 26 Dec 2026 (handbook Part 326).');
    }
    // the same column written as an object
    for (const m of src.matchAll(/\{\s*key:\s*'(teamList|place)'[^}]*\}\s*([^\s])/g)) {
      found.push(file + ': ' + m[1]);
      assert.ok(m[2] === ']' || m[2] === ')', file + ': the column "' + m[1] + '" is followed by another column. A list of teams is the LAST column (handbook Part 326).');
    }
  }
  // the sweep is looking at the tables it is meant to: if one of these stops matching, the sweep has gone blind and must be looked at
  for (const want of ['public/mod/accom.js: teams', 'public/mod/hopeadmin.js: teams', 'public/mod/hopeai.js: teams', 'public/mod/points.js: teams',
    'public/mod/bonus.js: place', 'public/mod/annual.js: teamList', 'public/mod/reports.js: teamList', 'public/mod/wkroles.js: teamList']) {
    assert.ok(found.includes(want), 'the sweep still sees ' + want);
  }
  assert.equal(found.filter(f => f === 'public/mod/hopeadmin.js: teams').length, 2, 'HOPE Admin: its own list and the Performance watch');
  assert.equal(found.filter(f => f === 'public/mod/reports.js: teamList').length, 2, 'Leader Reports: today\'s boards and the month\'s');
});

test('THE ANNUAL REPORT\'S LEADERS: which teams is the last column of the year\'s board, with or without the roles column; a month\'s board has no such column', () => {
  const src = read('public/mod/annual.js');
  const a = src.indexOf('function anLeaderCols_('), b = src.indexOf('\nfunction ', a + 10);
  assert.ok(a > 0 && b > a);
  const anLeaderCols_ = new Function('col', src.slice(a, b) + '\nreturn anLeaderCols_;')((key, label, kind) => ({ key, label, kind: kind || 'text' }));
  const keys = cols => cols.map(c => c.key);
  assert.deepEqual(keys(anLeaderCols_(false, '')), ['name', 'teams', 'months', 'sales', 'salesPct', 'ecolPct', 'colPct', 'recPct', 'general', 'teamList']);
  assert.deepEqual(keys(anLeaderCols_(true, '')), ['roles', 'name', 'teams', 'months', 'sales', 'salesPct', 'ecolPct', 'colPct', 'recPct', 'general', 'teamList']);
  assert.equal(anLeaderCols_(true, '').find(c => c.key === 'teams').kind, 'num', 'how many teams is a number and stays beside the name');
  assert.deepEqual(keys(anLeaderCols_(true, '2026-07')), ['roles', 'name', 'teams', 'months', 'sales', 'salesPct', 'ecolPct', 'colPct', 'recPct', 'general'], 'a month names no teams list');
});

test('LEADER REPORTS: on today\'s boards by role and on the month\'s, which teams comes after Cleared, the last figure; the total row still has a cell for it', () => {
  const src = stripComments(read('public/mod/reports.js'));
  const boards = [...src.matchAll(/col\('teams','Teams','num'\),\s*col\('initArrears','Initial','money'\),\s*col\('curArrears','Current','money'\),\s*\{key:'recovered'[^\n]*\}\},\s*col\('progress','Progress %','pct'\),\s*col\('cleared','Cleared','num'\),\s*col\('teamList','Which teams'\)\]/g)];
  assert.equal(boards.length, 2, 'both boards: Teams, Initial, Current, Recovered, Progress %, Cleared, Which teams');
  assert.ok(!/col\('teams','Teams','num'\),\s*col\('teamList'/.test(src), 'nowhere does the list of teams stand right after their count any more');
  assert.equal((src.match(/\{leader:'', teams:sec\.totals\.teams, teamList:''/g) || []).length, 2, 'each board\'s total row carries an empty cell for the list');
});

test('OFFICER LOCATIONS: the teams of a code are the last column of the list, after the last sync; the name with its map link is still the first', () => {
  const src = read('public/mod/reports.js');
  const a = src.indexOf('<table id="olTable">'), b = src.indexOf('</tbody></table>', a);
  assert.ok(a > 0 && b > a, 'the list is where it is expected');
  const block = src.slice(a, b);
  const heads = [...block.slice(0, block.indexOf('<tbody>')).matchAll(/<th>([^<]*)<\/th>/g)].map(m => m[1]);
  assert.deepEqual(heads, ['Jina / Name (bonyeza = ramani / tap = map)', 'Chanzo / Source', 'Wadhifa / Role', 'Simu / Phone', 'Usahihi / Accuracy', 'Ilipimwa / Fix taken', 'Ilisawazisha / Last sync', 'Timu / Team']);
  const row = block.slice(block.indexOf('return \'<tr><td>'));
  const cells = [...row.matchAll(/<td>/g)].length;
  assert.equal(cells, heads.length, 'a cell for every heading');
  assert.match(row, /\+ '<td>' \+ esc\(teams\) \+ '<\/td><\/tr>';/, 'the row ends with the teams');
  assert.ok(row.indexOf('olMapUrl_') < 0 && row.indexOf('esc(mapUrl)') < row.indexOf('esc(r.phone'), 'the map link is in the first cell, before the phone');
  assert.ok(row.indexOf('devAgo_(r.last_sync)') < row.indexOf('esc(teams)'), 'the last sync is before the teams');
});
