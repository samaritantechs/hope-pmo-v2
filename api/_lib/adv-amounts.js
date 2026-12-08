/* THE SALARY-ADVANCE AMOUNTS (handbook Part 204): the amounts a staff member may ask for. ONE definition, read by the request screen
   (advRequestPage), the request check (advRequest), the report and its card (advReport, advAmountsSave) and the helper's wording (claudian.js).
   It imports nothing, so every one of them can use it without a cycle.

   THE SETTING is one text row, ADVANCE_AMOUNTS: whole amounts separated by commas or semicolons, plain ("200000") or with comma thousands
   ("200,000"). Settings can be edited by hand, so the reader takes only the amounts that are within the limits below; a row that holds no
   such amount reads as the standard list, and the Advance report says which list is in use. */

export const ADV_AMOUNTS_KEY = 'ADVANCE_AMOUNTS';
export const ADV_AMOUNTS_DEFAULT = '50000, 100000, 150000, 200000';
/** The smallest and largest amount the report's card will save, and the most amounts it keeps. */
export const ADV_AMOUNT_MIN = 1000;
export const ADV_AMOUNT_MAX = 10000000;
export const ADV_AMOUNTS_MAX_COUNT = 12;

/** Every whole amount in a stored text, sorted and without repeats, nothing of zero or less. Plain digits and comma thousands both read
    ("200000", "200,000", "1,000,000"); a decimal is cut to its whole part; any other mark splits the text. */
export function advAmountsParse(text) {
  const toks = String(text == null ? '' : text).match(/-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?/g) || [];
  const nums = toks.map(t => Math.floor(Number(t.replace(/,/g, '')))).filter(n => Number.isFinite(n) && n > 0);
  return [...new Set(nums)].sort((a, b) => a - b);
}

/** The amounts in a stored text that are within the limits: what the reader may use. */
export function advAmountsValid(text) {
  return advAmountsParse(text).filter(n => n >= ADV_AMOUNT_MIN && n <= ADV_AMOUNT_MAX);
}

/** THE LIST A REQUEST IS CHECKED AGAINST AND THE SCREEN OFFERS: the valid amounts of the stored text, else the standard list. */
export function advAmountsFrom(stored) {
  const v = advAmountsValid(stored);
  return v.length ? v : advAmountsValid(ADV_AMOUNTS_DEFAULT);
}

/** Where the list in use comes from: 'default' (no row), 'saved' (the row holds an amount within the limits) or 'invalid' (the row holds
    none, so the standard list is in use until somebody saves a list). */
export function advAmountsSource(stored) {
  const s = String(stored == null ? '' : stored).trim();
  return !s ? 'default' : advAmountsValid(s).length ? 'saved' : 'invalid';
}

/** The list the report's card saves: whole amounts, each from ADV_AMOUNT_MIN to ADV_AMOUNT_MAX, no repeats, at least one and at most
    ADV_AMOUNTS_MAX_COUNT. Digit text is taken as it is typed, a comma thousands mark is taken off. Returns { list } (sorted) or { why }:
    the words to show. */
export function advAmountsCheck(raw) {
  if (!Array.isArray(raw)) return { why: 'Orodha ya viwango inahitajika. / The list of amounts is required.' };
  if (!raw.length) return { why: 'Weka angalau kiasi kimoja. / Keep at least one amount.' };
  if (raw.length > ADV_AMOUNTS_MAX_COUNT) return { why: 'Viwango visizidi ' + ADV_AMOUNTS_MAX_COUNT + '. / At most ' + ADV_AMOUNTS_MAX_COUNT + ' amounts.' };
  const list = [];
  for (const v of raw) {
    const shown = String(v == null ? '' : v).slice(0, 20);
    const s = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : shown.replace(/,/g, '').trim();
    if (!/^\d{1,12}$/.test(s)) return { why: 'Kiasi "' + shown + '" si nambari nzima. / "' + shown + '" is not a whole amount.' };
    const n = Number(s);
    if (n < ADV_AMOUNT_MIN || n > ADV_AMOUNT_MAX) {
      return { why: 'Kiasi ' + n + ' kiko nje ya ' + ADV_AMOUNT_MIN + ' hadi ' + ADV_AMOUNT_MAX + '. / ' + n + ' is outside ' + ADV_AMOUNT_MIN + ' to ' + ADV_AMOUNT_MAX + '.' };
    }
    list.push(n);
  }
  if (new Set(list).size !== list.length) return { why: 'Kiasi kimejirudia kwenye orodha. / An amount is repeated in the list.' };
  return { list: list.sort((a, b) => a - b) };
}

/** The text the setting is written as: plain whole amounts, comma and space between them ("50000, 100000"). */
export function advAmountsText(list) { return list.join(', '); }

/** A whole amount with comma thousands, as the rest of the portal shows it ("200,000"). */
export function advAmountShow(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
export function advAmountsShow(list) { return list.map(advAmountShow).join(', '); }
