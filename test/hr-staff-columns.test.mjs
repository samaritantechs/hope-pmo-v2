// HR STAFF DATA: THE DATE COLUMN IS "START DATE" AND THE S/N IS WHOLE (handbook Part 246).
//   "At HR Staff Data: Tarehe ya kuanza / startdte just call it start date, the sn column width isn't autofit leading to some rows
//    height being huge" -- the owner, 19 Dec 2026.
// Two small changes with one real fault behind the second: a list that sets S.fit wraps its cells to the card's width on a laptop, with
// `overflow-wrap:anywhere`, which makes the SMALLEST width of the S/N column one digit; the table then gave the column a share of one or
// two and every row number of two digits or more stood on several lines (header "S / N" on three), and a four-digit number made its whole
// row the tallest of the list. The S/N is one token and now stays whole.
// These are pins on the source: the label in the module, the rule in the page's stylesheet and the markup the rule is aimed at. What the
// browser does with them is measured by tools/browser-checks/portal-hr-staff-columns.mjs (the real page, the real server code, 1,300 staff).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const stripJs = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
const stripCss = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const adv = read('public/mod/advance.js'), app = read('public/app.html');

/** The text between the braces that open at `from` (the index of the opening brace), by counting. */
function blockAt(s, from) {
  assert.equal(s[from], '{', 'the block opens with a brace');
  let depth = 0;
  for (let i = from; i < s.length; i++) {
    if (s[i] === '{') depth++;
    else if (s[i] === '}' && --depth === 0) return s.slice(from + 1, i);
  }
  throw new Error('a block that never closes');
}
/** The inside of the stylesheet's `@media (min-width:900px)` block that holds the FIT rules. */
function fitMedia() {
  const css = stripCss(app.slice(app.indexOf('<style'), app.indexOf('</style>')));
  const at = css.indexOf('.scroll.fit th,.scroll.fit td{');
  assert.ok(at > 0, 'the FIT rules are in the stylesheet');
  const open = css.lastIndexOf('@media (min-width:900px){', at);
  assert.ok(open > 0 && open < at, 'the FIT rules sit inside the laptop-width media query');
  const block = blockAt(css, css.indexOf('{', open));
  assert.ok(block.includes('.scroll.fit th,.scroll.fit td{'), 'and that media block is the one that holds them');
  return block;
}

test('the staff list names its date column "Start date", and the form field keeps its own name', () => {
  const code = stripJs(adv);
  assert.ok(code.includes("col('reg_date','Start date','date')"), 'the list column reads just Start date');
  assert.ok(!code.includes('Tarehe ya kuanza'), 'the Swahili-first name is gone from the HR screens\' module');
  assert.ok(code.includes("fld('asReg', 'START DATE'"), 'the single-staff form field is unchanged: it was always START DATE');
  assert.ok(!code.includes("col('reg_date','Usajili"), 'and the column is not the older Usajili name either');
});

test('the leave request keeps its own label: its start date is a different date', () => {
  const leave = stripJs(read('public/mod/leave.js'));
  assert.ok(leave.includes('Tarehe ya kuanza / Start date'), 'the day a leave begins is not the day a staff member started work');
});

/** A selector's specificity as [ids, classes, elements] (enough for the selectors of this stylesheet: no pseudo-classes or attributes here). */
const spec = sel => [(sel.match(/#[\w-]+/g) || []).length, (sel.match(/\.[\w-]+/g) || []).length, (sel.replace(/[#.][\w-]+/g, ' ').match(/[a-zA-Z][\w-]*/g) || []).length];
const outranks = (a, b) => { for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; } return false; };

test('a list that wraps to the card keeps its S/N on one line, on a laptop', () => {
  const css = fitMedia();
  const m = /(\.scroll\.fit \.sn)\{([^}]*)\}/.exec(css);
  assert.ok(m, 'there is a rule for the S/N cells of a fitted list');
  const decl = m[2].replace(/\s+/g, '');
  assert.ok(/(^|;)white-space:nowrap(;|$)/.test(decl), 'it forbids a wrap');
  assert.ok(/(^|;)overflow-wrap:normal(;|$)/.test(decl), 'and takes back `anywhere`, which would otherwise make the column one digit wide');
  const g = /(\.scroll\.fit th,\.scroll\.fit td)\{\s*white-space:\s*normal;\s*overflow-wrap:\s*anywhere/.exec(css);
  assert.ok(g, 'the general rule it overrides is still the wrapping one: the S/N rule is the exception, not the way round');
  const general = g[1].split(',').map(x => spec(x.trim()));
  for (const gs of general) assert.ok(outranks(spec(m[1]), gs), 'the S/N rule out-ranks the general rule\'s selector (' + JSON.stringify(spec(m[1])) + ' against ' + JSON.stringify(gs) + '), so it wins whatever the order');
  assert.ok(css.indexOf('.scroll.fit .sn{') > css.indexOf('.scroll.fit th,.scroll.fit td{'), 'and it comes after it, as well');
});

test('the S/N rule is aimed at the markup the core draws', () => {
  const core = stripJs(app);
  assert.ok(core.includes(`'<th class="sn">S/N</th>'`), 'the header cell is class sn');
  assert.ok(core.includes(`'<td class="sn">'+(i+1)+'</td>'`), 'and so is each row number');
  assert.ok(core.includes(`'<th class="sn"><input type="checkbox" data-pickall="1"`), 'the tick column of a list with ticks is the same class, and is kept whole by the same rule');
  assert.ok(/th\.sn,td\.sn\{width:1%;/.test(stripCss(app).replace(/\s+/g, '')), 'the column is asked for the least width a table can give it');
});
