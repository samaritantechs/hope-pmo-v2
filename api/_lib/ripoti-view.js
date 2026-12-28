/* WHO SEES WHOSE LINE ON THE PHONE'S RIPOTI (the owner, 12 Dec 2026; handbook Part 272).

     "(23) Ripoti visibility hierarchy by role, settings-configurable (manager: self+FOs; GMO: self+managers+FOs+bike; no cross-level visibility without an
      explicit grant)."

   Read as (each word is one line to change, and the owner is told them):

     RIPOTI is the report screen of the HOPE Calls app, which only a leader opens (report() in call-core.js). The portal's Call Reports tab is not this screen and is
     not changed. A LEVEL is a position as the report already names it under a person's name (positionOf: Manager, OPM, GMO, Credit, Recovery, Expected, Bike, and
     Officer for a field officer): never a second reading of who is what. A leader sees THEMSELVES (always) and the levels their own level is given; a level the rule
     does not give them is not on their report at all, in none of its figures: not in the list, the team table, the totals or the role picker. The rule the owner
     gave is the default: a Manager sees Officer; a GMO sees Manager, Officer and Bike. "No cross-level visibility without an explicit grant" is the Settings row
     RIPOTI_VISIBILITY: each part is `role: the roles it sees`; what is typed there REPLACES the default for the roles it names, and a role it names with the word all
     sees every level again (that is the grant). A level that is neither typed nor in the default has NO limit (the owner named two, and a rule is not made up for the
     others): it sees what it saw. A dash switches the whole rule off. Somebody who holds two positions on Teams & Staff sees what either of them is given. An
     administrator (anyone who can open Settings) is never limited by it, so the rule can always be undone. A lost phone's line is not a level and stays where it was.

   WHAT IT COSTS /api/call (CLAUDE.md section 1: the reason is written beside the read). Only the LEADER-ONLY report asks for this row, by a tap, never an officer's
   handset, a list, the sync, the boot or the bell, and nothing on /api/upload. The row is ONE small read of one settings row, made beside the report's own reads, kept a
   minute for the whole process and shared while in flight; a first reading is waited for 1.5 seconds at most, a failed one is not asked again for half a minute, and while
   it cannot be had the rule is the DEFAULT (the owner's two lists: the stricter side, never an open report by mistake). Nothing is added to the database.

   What is kept is one parsed rule for a database: nothing about a person. */

export const RIPOTI_VIEW_KEY = 'RIPOTI_VISIBILITY';
/** The owner's two lists, as text (it is what an empty row means, and what the Settings screen says). */
export const RIPOTI_VIEW_DEFAULT = 'Manager: Officer; GMO: Manager, Officer, Bike';
export const RIPOTI_RULE_TTL_MS = 60 * 1000;         // a change typed in Settings reaches the phone's Ripoti within a minute
export const RIPOTI_RULE_STALE_MS = 10 * 60 * 1000;  // a reading this young stands in when a newer one fails or is late
export const RIPOTI_RULE_PAUSE_MS = 30 * 1000;       // a failed read is not asked again sooner: a struggling database is asked for less
export const RIPOTI_RULE_BUDGET_MS = 1500;           // a first reading is waited for this long and no longer
const RIPOTI_RULE_STUCK_MS = 30 * 1000;              // a read still in flight after this is not joined: another is started

/* ---------- a level, as a word ---------- */
/** The levels the report names, in the order a screen lists them (positionOf's own: POS_ORDER and then the field officer). */
export const LEVEL_ORDER = ['MANAGER', 'OPM', 'GMO', 'CREDIT', 'RECOVERY', 'EXPECTED', 'BIKE', 'OFFICER'];
export const LEVEL_LABEL = { MANAGER: 'Manager', OPM: 'OPM', GMO: 'GMO', CREDIT: 'Credit', RECOVERY: 'Recovery', EXPECTED: 'Expected', BIKE: 'Bike', OFFICER: 'Officer' };
const WHOLE = {
  'FO': 'OFFICER', 'FOS': 'OFFICER', 'F O': 'OFFICER', 'FIELD OFFICER': 'OFFICER', 'FIELD OFFICERS': 'OFFICER', 'LOAN OFFICER': 'OFFICER', 'LOAN OFFICERS': 'OFFICER',
  'OFFICERS': 'OFFICER', 'AFISA': 'OFFICER', 'MAAFISA': 'OFFICER', 'TEAM': 'OFFICER',
  'MANAGERS': 'MANAGER', 'MENEJA': 'MANAGER', 'MAMENEJA': 'MANAGER', 'GMOS': 'GMO', 'OPMS': 'OPM',
  'EARLY COLLECTION': 'EXPECTED', 'CREDIT ANALYST': 'CREDIT', 'CREDIT ANALYSTS': 'CREDIT',
};
/** A level, from any way it is written or typed: the report's own label, an access code's role ("GMO KAGERA", "Manager - Bukoba", "PMO RECOVERY", "Field Officer"),
    or a word in the rule. The same folding for the people on the list, for the person looking and for the words of the rule, so that they cannot disagree. A role the
    report only types (Management, Legal, Pmo collection) is its own upper-case words. Blank is an Officer, as the report reads it. */
export function levelOf(text) {
  const up = String(text == null ? '' : text).toUpperCase().replace(/\./g, '').replace(/[^A-Z0-9]+/g, ' ').trim();
  if (!up) return 'OFFICER';
  if (WHOLE[up]) return WHOLE[up];
  const first = up.split(' ')[0];
  if (first === 'BIKE') return 'BIKE';
  if (/\bRECOVERY\b/.test(up)) return 'RECOVERY';              // "PMO RECOVERY" and "RECOVERY OFFICER" are the same job as the sheet's recovery column (positionOf)
  if (/\bEXPECTED\b/.test(up)) return 'EXPECTED';
  if (first === 'MANAGER' || first === 'GMO' || first === 'OPM' || first === 'CREDIT') return first;
  return up;
}
const capWords_ = k => { const s = String(k || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
/** The names of the levels in an allowed set, in the report's own order, the ones it types last (as the report writes them). */
export function levelLabels(allow) {
  const set = allow instanceof Set ? allow : new Set(allow || []);
  const known = LEVEL_ORDER.filter(k => set.has(k)).map(k => LEVEL_LABEL[k]);
  const other = [...set].filter(k => !LEVEL_LABEL[k]).sort().map(capWords_);
  return [...known, ...other];
}

/* ---------- the rule, as text ---------- */
const OFF_WORDS = /^(?:-+|\u2014|off|none|zima|hakuna)$/i;
const ALL_WORDS = new Set(['ALL', 'EVERYONE', 'EVERYBODY', 'EVERY ROLE', 'ANY', '*', 'WOTE', 'KILA MTU', 'VYEO VYOTE']);
const SELF_WORDS = new Set(['SELF', 'ME', 'MYSELF', 'YOURSELF', 'MIMI', 'MWENYEWE', 'NONE', 'NOBODY', 'NO ONE', 'HAKUNA', '-']);
const norm_ = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toUpperCase().replace(/\.+$/, '');
/** One text's parts: a Map(level -> { all, see: Set of levels }) and the parts that could not be read, as typed. The same role named twice adds up. Pure. */
function partsOf_(text) {
  const rules = new Map(), ignored = [];
  for (const raw of String(text == null ? '' : text).split(/[;\n\r]+/)) {
    const part = raw.trim();
    if (!part) continue;
    const m = /^([^:=\u2192]+?)\s*(?::|=|->|\u2192)\s*([\s\S]*)$/.exec(part);
    if (!m || !m[1].trim() || !m[2].trim()) { ignored.push(part); continue; }
    const who = levelOf(m[1]);
    const r = rules.get(who) || { all: false, see: new Set() };
    let read = false;
    for (const item of m[2].split(/\s*(?:,|\+|&)\s*|\s+(?:and|na)\s+/i)) {
      const w = norm_(item);
      if (!w) continue;
      read = true;
      if (ALL_WORDS.has(w)) r.all = true;
      else if (SELF_WORDS.has(w)) continue;                      // yourself is always seen: the word is allowed, and says nothing more
      else r.see.add(levelOf(w));
    }
    if (!read) { ignored.push(part); continue; }
    rules.set(who, r);
  }
  return { rules, ignored };
}
/** The rule a Settings value means: { off, rules, ignored, source } -- source 'default' (the row is empty), 'settings' (a row is typed) or 'off' (a dash). What is typed
    replaces the default for the roles it names and adds the others; the roles it does not name keep the default. A part that cannot be read is handed back, never obeyed.
    Never throws. Pure. */
export function viewRulesOf(text) {
  const raw = String(text == null ? '' : text).trim();
  if (raw && OFF_WORDS.test(raw)) return { off: true, rules: new Map(), ignored: [], source: 'off' };
  const rules = new Map(partsOf_(RIPOTI_VIEW_DEFAULT).rules);
  const typed = raw ? partsOf_(raw) : { rules: new Map(), ignored: [] };
  for (const [k, r] of typed.rules) rules.set(k, r);
  return { off: false, rules, ignored: typed.ignored, source: raw ? 'settings' : 'default' };
}
/** What the Settings row refuses to hold: the parts that cannot be read, as typed, or an empty list. */
export function viewRulesProblems(text) {
  const raw = String(text == null ? '' : text).trim();
  if (!raw || OFF_WORDS.test(raw)) return [];
  return partsOf_(raw).ignored;
}
/** THE LEVELS A PERSON MAY SEE, or null when they have no limit. `held` is the levels the person holds (one, or several when Teams & Staff names them in several columns);
    a person sees what any of them is given, and a level with no rule, or one given the word all, has no limit. Pure. */
export function allowOf(rules, held) {
  if (!rules || rules.off || !(rules.rules instanceof Map)) return null;
  const out = new Set();
  let any = false;
  for (const k of held || []) {
    const r = rules.rules.get(k);
    if (!r || r.all) return null;
    any = true;
    for (const s of r.see) out.add(s);
  }
  return any ? out : null;
}
/** What the screen says of the limit (the server's words, drawn as text): who the viewer sees, in both languages. Never a person. */
export function viewNoteOf(allow) {
  const names = levelLabels(allow);
  return names.length
    ? 'Kwenye Ripoti unaona wewe mwenyewe na vyeo hivi tu: ' + names.join(', ') + '. Kikomo hiki kinawekwa kwenye Settings na msimamizi. '
      + '/ On the Report screen you see yourself and these roles only: ' + names.join(', ') + '. The limit is set in Settings by an administrator.'
    : 'Kwenye Ripoti unaona wewe mwenyewe tu. Kikomo hiki kinawekwa kwenye Settings na msimamizi. '
      + '/ On the Report screen you see yourself only. The limit is set in Settings by an administrator.';
}
/** A short stamp of what a viewer is allowed, for a reading kept per allowance (the helper's): the same allowance, the same stamp. */
export const allowSigOf = allow => (allow instanceof Set ? [...allow].sort().join(',') : '');

/* ---------- the row, read and kept ---------- */
const DEFAULT_RULES = viewRulesOf('');
const memo = new WeakMap();                          // db -> { at, val, p, pAt, failAt }
/** A promise, or `fallback` once `ms` have passed (never rejects). */
function within_(p, ms, fallback) {
  let t = null;
  const late = new Promise(res => { t = setTimeout(() => res(fallback), ms); if (t && t.unref) t.unref(); });
  return Promise.race([p.then(v => { clearTimeout(t); return v; }, () => { clearTimeout(t); return fallback; }), late]);
}
let budgetMs_ = RIPOTI_RULE_BUDGET_MS;
export function _ripotiRuleBudget(ms) { budgetMs_ = ms == null ? RIPOTI_RULE_BUDGET_MS : ms; }      // tests only: the wait is real time
/** THE RULE AS THE PHONE'S RIPOTI READS IT: the Settings row parsed (viewRulesOf), kept a minute for the whole process, shared while in flight, a first reading waited
    for 1.5 seconds at most, a failed read not asked again for half a minute, and the DEFAULT when nothing has been had. Never throws. */
export async function ripotiRuleAsk(db, nowMs) {
  try {
    const at = nowMs == null ? Date.now() : nowMs;
    let m = memo.get(db);
    if (!m) memo.set(db, m = { at: 0, val: null, p: null, pAt: 0, failAt: null });
    if (m.val && at >= m.at && (at - m.at) < RIPOTI_RULE_TTL_MS) return m.val;
    const standIn = (m.val && Math.abs(at - m.at) < RIPOTI_RULE_STALE_MS) ? m.val : DEFAULT_RULES;
    if (m.failAt != null && at >= m.failAt && (at - m.failAt) < RIPOTI_RULE_PAUSE_MS) return standIn;
    if (!m.p || Math.abs(at - m.pAt) > RIPOTI_RULE_STUCK_MS) {
      const mine = (async () => {
        const { data, error } = await db.from('settings').select('value').eq('key', RIPOTI_VIEW_KEY).maybeSingle();
        if (error) throw new Error(String(error.message || 'the settings row could not be read'));
        return viewRulesOf(data ? data.value : '');
      })();
      m.p = mine; m.pAt = at;
      mine.then(v => { if (!(m.val && m.at > at)) { m.val = v; m.at = at; } m.failAt = null; },        // an older read never replaces a newer one
        e => { m.failAt = at; console.warn('[call] the Ripoti visibility row could not be read: ' + String((e && e.message) || e)); })
        .then(() => { if (m.p === mine) m.p = null; });
    }
    return await within_(m.p, budgetMs_, standIn);
  } catch (e) { return DEFAULT_RULES; }
}
/** An edit of the row in Settings is felt by the next report: what is kept for this database is forgotten. */
export function clearRipotiRule(db) { try { memo.delete(db); } catch (e) { /* nothing is worth an error */ } }
