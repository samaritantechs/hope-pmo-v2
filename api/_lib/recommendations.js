/* RECOMMENDATIONS -- what a designated staff has seen to be weak in a person, a team or a zone (handbook Part 265).

     "new 'Recommendations' tab: a designated staff picks a person/zone/team, logs weaknesses by checkbox+comment,
      feeds points and training needs."
                                                  -- the owner, 12 Dec 2026, the tasking, item 17 (their own words are not kept; this line is)

   READ AS (each one the owner's to change, in one place):
     - A DESIGNATED STAFF is whoever holds the Recommendations tab: ticked on Roles & access for a role, or on one access code's own tabs; the admin
       holds it without a tick. A view-only code reads the screen and is handed no form and no button.
     - A recommendation is ONE subject (a person from HR's registry, a team from Teams & Staff, or a zone), the weakness boxes ticked (at least one),
       and a comment (optional, one line, 300 characters). It is a record of what somebody saw. It is not a decision: it approves, reduces, refuses and
       pays nothing, and nobody is told that it exists but the people who hold the tab.
     - THE BOXES are twelve built-in ones (below), or the owner's own list in the Settings row RECOMMENDATION_WEAKNESSES (one line, boxes separated by a
       semicolon). The words of a box are kept on the entry exactly as they were shown, so a box renamed later is a new box and old entries keep their words.
     - "FEEDS TRAINING NEEDS" is the Training needs card at the top of the tab: for each weakness, how many different people, teams and zones were named in
       the last RECOMM_WINDOW_DAYS days, whoever named them and however often. An entry that was taken back counts for nothing.
     - "FEEDS POINTS" is read as: the Points report shows, beside each person, how many weaknesses were logged against them that week. It is information:
       it changes nobody's points, level or bonus. Whether a weakness should take points off, and how many, is a pay number and the owner's to type: until
       they do the build pays and reduces nothing.
     - Who sees an entry: the people who hold the tab AND reach the subject's zone (the advance desk's own rule); the admin and a code over every team
       reach every zone. A subject that carries no zone is seen by those who reach every zone only.
   Pure rules only, no imports (the same shape as staff-change.js): the functions that read the book and the registry are in portal-core.js. */

/** The migration that makes the table the entries are kept in. Until it is run nothing can be logged, and the screens say so and name it. */
export const RECOMM_FILE = 'db/RUN-ME-128-recommendations.sql';

/** The Settings row that holds the owner's own list of boxes. Blank: the built-in twelve. */
export const RECOMM_WEAKNESSES_KEY = 'RECOMMENDATION_WEAKNESSES';

export const RECOMM_KINDS = ['person', 'team', 'zone'];

/** How far back the training needs and the list reach, in days. */
export const RECOMM_WINDOW_DAYS = 90;
/** The most entries the list shows (the newest). The training needs are counted over all of the window. */
export const RECOMM_SHOWN = 100;
/** A comment is a few words on one line, not an essay. */
export const RECOMM_REMARK_MAX = 300;
/** A box is a short phrase; the list is short enough to tick through. */
export const RECOMM_LABEL_MAX = 80;
export const RECOMM_BOXES_MAX = 30;

/** The twelve boxes a book starts with, each "Swahili / English" as every label here is. The last one is there so that a weakness no box names can still
    be logged: it is ticked and described in the comment. They follow what the company measures (portfolio calls, sales, early collection, collection,
    recovery) and what its staff are asked to do (follow-up, daily tasks, reports, customer care, the system, leading a team). Mine, not the owner's. */
export const RECOMM_DEFAULT_BOXES = [
  'Simu za portfolio ni chache / Too few portfolio calls',
  'Mauzo chini ya lengo / Sales below target',
  'Ukusanyaji wa mapema ni mdogo / Early collection is low',
  'Ukusanyaji ni mdogo / Collection is low',
  'Urejeshaji wa wadaiwa ni mdogo / Recovery of defaulters is low',
  'Ufuatiliaji wa wateja ni dhaifu / Weak follow-up of customers',
  'Kazi za kila siku hazikamiliki / Daily tasks are not completed',
  'Ripoti zinachelewa au zina makosa / Reports are late or wrong',
  'Huduma kwa wateja ni dhaifu / Weak customer care',
  'Hatumii mfumo ipasavyo / Does not use the system properly',
  'Uongozi wa timu ni dhaifu / Weak team leadership',
  'Nyingine, andika kwenye maoni / Other, write it in the comment',
];

const norm = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase();
const clip = (v, n) => { const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

/** A line of free text kept as one line, cut at the limit. */
export function cleanRemarks(v, max = RECOMM_REMARK_MAX) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
}

/** THE BOXES TO OFFER: the owner's list from the Settings row (boxes separated by a semicolon or a line break, each cut at RECOMM_LABEL_MAX, a box
    named twice once, at most RECOMM_BOXES_MAX), or the built-in twelve when the row is blank or holds nothing readable. `custom` says which. Never throws. */
export function boxesOf(text) {
  const seen = new Set(), out = [];
  for (const part of String(text == null ? '' : text).split(/[;\n\r]+/)) {
    const label = part.replace(/\s+/g, ' ').trim().slice(0, RECOMM_LABEL_MAX).trim();
    const k = norm(label);
    if (!k || seen.has(k)) continue;
    seen.add(k); out.push(label);
    if (out.length >= RECOMM_BOXES_MAX) break;
  }
  return out.length ? { boxes: out, custom: true } : { boxes: RECOMM_DEFAULT_BOXES.slice(), custom: false };
}

/** WHAT WAS TICKED, checked against what was OFFERED. Only a box on the list can be written (a request made by hand cannot invent a weakness: free words
    go in the comment); a box named twice is one; at least one is needed. Matched by the words, blanks and case aside, and the offered spelling is what is
    kept. { labels } or { why } (the words to show, in both languages). */
export function checkTicks(offered, ticked) {
  const byKey = new Map((Array.isArray(offered) ? offered : []).map(l => [norm(l), l]));
  const out = [];
  for (const t of Array.isArray(ticked) ? ticked : []) {
    const k = norm(t);
    if (!k) continue;
    const hit = byKey.get(k);
    if (!hit) return { why: 'Kisanduku "' + clip(t, 40) + '" hakipo tena kwenye orodha: fungua tabo upya. / The box "' + clip(t, 40) + '" is no longer on the list: open the tab again.' };
    if (!out.includes(hit)) out.push(hit);
  }
  if (!out.length) return { why: 'Weka alama kwenye angalau kisanduku kimoja cha udhaifu. / Tick at least one weakness box.' };
  return { labels: out };
}

/** What is wrong with the shape of an entry before the book is read, or null. */
export function addProblem({ kind, key }) {
  if (!RECOMM_KINDS.includes(kind)) return 'Chagua unamhusu: mtu, timu au zone. / Choose who it is about: a person, a team or a zone.';
  if (!String(key == null ? '' : key).trim()) {
    return kind === 'person' ? 'Chagua mtu kutoka kwenye orodha ya HR. / Choose a person from HR\'s list.'
      : kind === 'team' ? 'Chagua timu. / Choose a team.' : 'Chagua zone. / Choose a zone.';
  }
  return null;
}

/** The submission number the page makes once for each opening of its form, cleaned to what an id may hold. A press that is repeated (a double tap, a retry
    after a slow answer) carries the same number, so it is the same entry: the server makes the entry's id from it. Blank when the page sent none. */
export function sidOf(v) {
  return String(v == null ? '' : v).replace(/[^A-Za-z0-9-]/g, '').slice(0, 64);
}

/** WHO AN ENTRY IS ABOUT, as one key: a person by the registry id (their name when an older entry kept none), a team or a zone by its name, upper-cased.
    Two entries about the same subject are one subject, whoever wrote them. */
export function subjectKey(e) {
  const kind = String((e && (e.kind || e.subject_kind)) || '');
  const id = String((e && (e.subject_id || e.key)) || '').trim();
  const name = String((e && (e.name || e.subject_name)) || '').replace(/\s+/g, ' ').trim().toUpperCase();
  return kind + '|' + (kind === 'person' && id ? id : name);
}

/** THE TRAINING NEEDS: from the entries (each { kind, subject_id | key, name | subject_name, weaknesses[], created_at }), one row for each weakness
    named: how many DIFFERENT people, teams and zones were named for it, how many entries named it, and when it was last named. The most subjects first.
    A box is one weakness whatever its case; the words first seen are kept. A subject named twice for one weakness counts once. Never throws. */
export function needsOf(entries) {
  const by = new Map();
  for (const e of Array.isArray(entries) ? entries : []) {
    const subject = subjectKey(e);
    const kind = String((e && (e.kind || e.subject_kind)) || '');
    for (const w of Array.isArray(e && e.weaknesses) ? e.weaknesses : []) {
      const k = norm(w);
      if (!k) continue;
      const x = by.get(k) || { label: String(w).replace(/\s+/g, ' ').trim(), people: new Set(), teams: new Set(), zones: new Set(), entries: 0, last: null };
      (kind === 'person' ? x.people : kind === 'team' ? x.teams : x.zones).add(subject);
      x.entries += 1;
      const at = e.created_at ? String(e.created_at) : null;
      if (at && (!x.last || at > x.last)) x.last = at;
      by.set(k, x);
    }
  }
  return [...by.values()].map(x => ({ label: x.label, people: x.people.size, teams: x.teams.size, zones: x.zones.size, entries: x.entries, last: x.last }))
    .sort((a, b) => (b.people + b.teams + b.zones) - (a.people + a.teams + a.zones) || b.entries - a.entries || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
}

/** The totals above the list: entries, and the different people, teams and zones named, and the boxes ticked in all. */
export function totalsOf(entries) {
  const people = new Set(), teams = new Set(), zones = new Set();
  let n = 0, boxes = 0;
  for (const e of Array.isArray(entries) ? entries : []) {
    n += 1;
    boxes += Array.isArray(e && e.weaknesses) ? e.weaknesses.length : 0;
    const kind = String((e && (e.kind || e.subject_kind)) || '');
    (kind === 'person' ? people : kind === 'team' ? teams : zones).add(subjectKey(e));
  }
  return { entries: n, people: people.size, teams: teams.size, zones: zones.size, boxes };
}

/** The words the screens say to a person who may not log, and the note for a viewer whose teams carry no zone. */
export const RECOMM_NOZONE = 'Timu zako hazina zone kwenye Teams & Staff, kwa hiyo huwezi kuona wala kuandika mapendekezo: muulize admin aweke zone. '
  + '/ Your teams carry no zone on Teams & Staff, so you can neither see nor log recommendations: ask the admin to set a zone.';
