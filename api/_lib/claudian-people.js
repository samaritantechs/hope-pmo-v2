/* =====================================================================================
   WHO IS WHO -- what Claudian-PMO may say about the people above a person, and whom a person is sent to for a code (handbook Part 174).

     "as long as people who ask are staff just check across usernames and answer appropriate - ive seen staff ask about their leaders names wishing to know the
      hierarchy and you just cut them off bro"
     "it only cant provide statistics of teams someone has no acess to. If one needs a team or leader code - tell them to check PMO Data or Admin"
                                                                                                                                  -- the owner, 29 Nov 2026

   WHAT IT IS GIVEN. The leaders named on the person's OWN teams on Teams & Staff: for each role column, the name and the teams. They come from the rows `teamRowsOf` (claudian.js)
   has read for the zone beside a name since Part 155, kept sixty seconds: THIS MODULE READS NOTHING and adds no read to any request. NAMES, ROLES AND TEAMS ONLY: those rows carry
   no phone number, no staff ID and no access code (the read asks for `team`, `zone` and the nine role columns), and nothing here ever reads one. It does not say who reports to whom:
   the columns are what Teams & Staff names, and the model is told so.

   WHO IS LISTED. A person scoped to teams is given the leaders of THOSE teams and nobody else's: a leader of another team is not named to them, which is the owner's own rule
   of 25 Nov ("privacy of the other depts data"), held as mechanism and not as a request to the model. A person who holds every team (the admin) is given every team's, grouped by
   person and cut at LEADERS_MAX names, the ones a question names first. Only a question about people carries the line (wantsPeople): the other questions pay nothing for it.

   WHO A NAME IS (handbook Part 350; the owner, 29 Dec 2026, of staff who asked "who is ..." and were told "I don't know": "It should be capable to answer such too"). A question that asks who somebody is
   is looked for by the words of the name among the sign-in names (claudian.js reads the codes' name, role and teams and nothing else, only for such a question) and the two contacts typed in Settings.
   The model is told the name, the role and the zone, and which of the asker's OWN teams that person is named on: never a phone, a staff ID, a code, or another person's list of teams.

   THE CODES. Who to ask for a team code, a leader's code or an access code is two first names the owner types in Settings (CLAUDIAN_CONTACT_PMO_DATA, CLAUDIAN_CONTACT_ADMIN): never
   in the repository. The helper states no code, ever (the prompt says so and the line carries no code).
   ===================================================================================== */
import { leaderCell, zoneAnswer } from './zone.js';
import { looseSame } from './holders.js';

const K = s => String(s == null ? '' : s).trim().toUpperCase();

/** The Settings rows that hold the two names a person is sent to for a code. */
export const CONTACT_KEYS = { pmoData: 'CLAUDIAN_CONTACT_PMO_DATA', admin: 'CLAUDIAN_CONTACT_ADMIN' };
/** How many people are named to the model for one question, and how many teams are written out beside one person before the rest are counted. */
export const LEADERS_MAX = 14;
export const LEADERS_TEAMS_SHOWN = 3;

/** The order the roles are written in, and the words for them (the English words of Teams & Staff's own columns). No order here says who reports to whom. */
const ORDER = ['gmo', 'opm', 'manager', 'recovery', 'expected', 'credit', 'bike', 'legal', 'collection'];
export const ROLE_LABEL = { gmo: 'GMO', opm: 'OPM', manager: 'Manager', recovery: 'Recovery', expected: 'Early collection', credit: 'Credit', bike: 'Bike recovery', legal: 'Legal', collection: 'PMO Collection' };

/* THE QUESTIONS THAT ARE ABOUT PEOPLE, in the words staff use (English, Swahili, and the two mixed). A false hit costs one line of context; a miss costs a person being told the
   helper cannot say who their leader is: the lists lean wide. */
const PEOPLE_RE = new RegExp([
  "\\bwho(?:'s|\\s+is|\\s+are|\\s+leads?|\\s+manages?|\\s+supervis(?:es?|ors?)|\\s+heads?|\\s+runs?|\\s+owns?)\\b",
  '\\bwho\\s+do\\s+i\\s+(?:report|answer)',
  '\\bmy\\s+(?:leaders?|boss(?:es)?|supervisors?|managers?|gmo|opm|heads?|superiors?|seniors?)\\b',
  '\\b(?:hierarch(?:y|ies)|chain\\s+of\\s+command|in\\s+charge|reports?\\s+to|reporting\\s+line|team\\s+leaders?|zone\\s+leaders?|leaders?\\s+of|names?\\s+of\\s+(?:the\\s+)?(?:gmo|opm|manager|leader)s?)\\b',
  '\\bnani\\s+(?:ni|yuko|anaongoza|anasimamia|ndiye|msimamizi|kiongozi|meneja|bosi|gmo|opm)\\b', '\\bni\\s+nani\\b', '\\banaitwa\\s+nani\\b', '\\bnani\\s+wangu\\b',
  '\\b(?:kiongozi|viongozi|bosi|mabosi|msimamizi|wasimamizi|mkuu\\s+wangu|wakuu|uongozi|naripoti|ninaripoti|ninaongozwa|anaongoza|wanaongoza|(?:gmo|opm|meneja|manager)\\s+wangu|jina\\s+la\\s+(?:gmo|opm|meneja|manager|kiongozi))\\b',
  // asking to change, set, correct or remove a leader's name, or naming the one who left, is a question about the RECORD of who leads (handbook Part 187): the answer has to state what Teams &
  // Staff holds, and when it names somebody else than the person asking, the system asks whether it is out of date (claudian.js clashNote). The owner's own chat was one such question.
  '\\b(?:chang(?:e|es|ed|ing)|updat(?:e|es|ed|ing)|replac(?:e|es|ed|ing)|remov(?:e|es|ed|ing)|correct(?:s|ed|ing)?|edit(?:s|ed|ing)?|set|put)\\b[^.?!]{0,40}\\b(?:gmo|opm|managers?|leaders?)\\b',
  '\\b(?:previous|former|old|outgoing)\\s+(?:gmo|opm|manager|leader)\\b',
  '\\b(?:badili(?:sha|ka)?|kubadili(?:sha)?|kubadiri|weka|kuweka|ondoa|kuondoa|rekebisha|kurekebisha|sahihisha|futa)\\b[^.?!]{0,40}\\b(?:gmo|opm|meneja|manager|kiongozi|viongozi)\\b',
  '\\b(?:gmo|opm|meneja|manager|kiongozi)\\s+(?:aliyepita|aliepita|wa\\s+zamani)\\b',
  // a role AND A PLACE and nothing else ("Legal wa Dodoma", "manager of Kongowe"): the whole short question is that, so a sentence that only mentions a role is not taken for one (Part 350)
  '^\\s*(?:na\\s+)?(?:gmo|opm|meneja|manager|legal|wakili|mwanasheria|recovery|credit|bike)\\s+(?:wa|of)\\s+[a-z][a-z .\']{2,28}\\??\\s*$',
].join('|'), 'i');
const CODE_RE = /\b(?:access\s*codes?|team\s*codes?|leader\s*codes?|passcodes?|passwords?|codes?|log\s*in|login|sign\s*in|kodi|msimbo|misimbo|nenosiri|namba\s+ya\s+siri|kuingia)\b/i;

/* A QUESTION THAT NAMES A PERSON ("who is Zeno", "Quill data ni nani", handbook Part 350). The words staff use to ask who somebody is. */
const NAME_ASK_RE = new RegExp([
  "\\bwho(?:'s|\\s+is|\\s+are|\\s+was)\\b", '\\bni\\s+nani\\b', '\\bnani\\s+ni\\b', '\\bni\\s+mtu\\s+gani\\b', '\\bni\\s+wa\\s+(?:team|timu|zone)\\s+gani\\b', '\\banafanya\\s+kazi\\s+gani\\b',
  '\\b(?:unamjua|unamfahamu|mnamjua|unamtambua|namjuaje|namfahamu|namfahamuje|nampataje|ninampataje|anaitwa\\s+nani)\\b',
  '\\b(?:do\\s+you\\s+know|tell\\s+me\\s+about|have\\s+you\\s+heard\\s+of)\\b', "\\bwhat\\s+(?:does|is)\\s+[a-z']+\\s+(?:do|role|job|position)\\b", "\\b[a-z]+'s\\s+(?:role|job|position)\\b",
].join('|'), 'i');
/** A question about a customer or a guarantor is never a question about a member of staff, whatever its words. */
const NOT_OF_STAFF_RE = /\b(?:mteja|wateja|customers?|clients?|mdhamini|wadhamini|guarantors?|mkopaji|wakopaji|borrowers?)\b/i;
/** The words of such a question that are never a person's name: the question words, the role words, the loan words. What is left may be a name, and is looked for among the sign-in names. */
const NOT_NAMES = new Set(('who whos whom whose what whats which where when why how are was were the and but not for with from about into your our their his her this that these those there here now '
  + 'today tonight yesterday tomorrow week month year does did done doing you know tell heard have has had can could would should will may one any all some other new old next person people someone anyone '
  + 'everyone guy man woman lady sir madam name names named called calls call calling caller team teams timu zone zones kanda branch tawi office ofisi company kampuni hope pmo system mfumo app portal hopecalls '
  + 'claudian bot agent officer officers afisa maafisa manager managers meneja mameneja gmo gmos opm opms leader leaders kiongozi viongozi boss bosses bosi mabosi admin admins admini adimini administrator data '
  + 'legal wakili mwanasheria lawyer sheria credit recovery collection collections ecol col early bike finance fedha mhasibu accountant audit auditor mkaguzi director mkurugenzi ceo supervisor supervisors '
  + 'msimamizi wasimamizi mkuu wakuu role roles job position kazi wadhifa cheo responsible charge behind ahead best worst least most top bottom first last highest lowest sales target targets lengo malengo '
  + 'loan loans mkopo mikopo mauzo marejesho rejesho deni madeni arrears defaulter defaulters wadaiwa mdaiwa expired chronic sugu promise ahadi report reports ripoti number numbers namba simu phone code codes '
  + 'msimbo misimbo password nenosiri help msaada question questions swali maswali jibu answer mambo habari kwema sawa asante ahsante tafadhali samahani naomba nataka nipe niambie nisaidie swali '
  + 'nani huyu huyo yule hawa hao wale hii hiyo hizi hizo ile wangu yangu zangu langu changu vyangu yetu wetu yako wako yake wake mimi wewe yeye sisi nyie ninyi mtu watu gani ipi upi yupi wapi lini vipi '
  + 'sana zaidi kidogo chini juu leo jana kesho wiki mwezi mwaka sasa bado pia tena kabisa tu kwa kuwa kama ama lakini ila hata hivi hivyo huko hapa pale kule mbona kwanini anaitwa anaongoza anasimamia '
  + 'anafanya unamjua unamfahamu mnamjua unamtambua namjuaje namfahamu namfahamuje nampataje ninampataje jina hapigi hawapigi anayepiga wanaopiga mwenye mwingine wengine wote kila '
  + 'bora hodari nyuma mbele kwanza mwisho anaongoza wanaongoza approve approves approval approved pay pays paid handle handles manage manages lead leads check checks upload uploads see sees get gets give gives ask asks '
  + 'sign signs open close change changes update updates make makes take takes add adds remove removes send sends supposed allowed follow follows work works working away back still just only also too very '
  + 'mzuri mbaya mpya zamani aliyepita aliyeondoka aliyepo sasa hivi ndio ndiyo hapana je ndo yaani mfano kuhusu pekee peke').split(/\s+/));
const MARKS = new RegExp('[\\u0300-\\u036f]', 'g');
const POSSESSIVE = new RegExp("['\\u2019]s\\b", 'g');
/** The words of a name or a question, as they are compared: accents and apostrophes taken off, lowercase, three letters or more. */
const nameWords = s => String(s == null ? '' : s).normalize('NFD').replace(MARKS, '').replace(/['’]/g, '').toLowerCase().match(/[a-z]{3,}/g) || [];
/** How many words of a question are taken for a name, and how many people are named to the model for one question. */
export const NAMES_ASKED_MAX = 4;
export const NAMED_MAX = 4;

/** The words of a question that may be a person's name: [] unless it asks who somebody is, and [] for a question about a customer or a guarantor. */
export function namesAsked(q) {
  const s = String(q == null ? '' : q);
  if (!NAME_ASK_RE.test(s) || NOT_OF_STAFF_RE.test(s)) return [];
  const out = [];
  for (const w of nameWords(s.replace(POSSESSIVE, ' '))) {
    if (!NOT_NAMES.has(w) && !out.includes(w)) out.push(w);
    if (out.length === NAMES_ASKED_MAX) break;
  }
  return out;
}
/** The Admin and PMO Data are two contacts typed in Settings: a question that asks who or where they are is one the two names answer (and a code question already carries them). */
export const wantsContact = q => /\b(?:admin|admini|adimini|administrator|pmo\s*data)\b/i.test(String(q == null ? '' : q)) && (NAME_ASK_RE.test(String(q)) || PEOPLE_RE.test(String(q)));

/** Whether a question is about who people are (a leader, a boss, the hierarchy). */
export const wantsPeople = q => PEOPLE_RE.test(String(q == null ? '' : q));
/** Whether a question is about a code (a team code, a leader's code, an access code, logging in). */
export const wantsCode = q => CODE_RE.test(String(q == null ? '' : q));

const squeeze = s => String(s).replace(/\s+/g, ' ').trim();
const teamsText = teams => (teams.length <= LEADERS_TEAMS_SHOWN ? teams.join(', ') : teams.slice(0, LEADERS_TEAMS_SHOWN).join(', ') + ' +' + (teams.length - LEADERS_TEAMS_SHOWN));

/** THE LEADERS OF A PERSON'S OWN TEAMS, as lines for the model: [{ parts, more, teams }]. `parts` are 'GMO: Mary Mwita (KONGOWE, HIMO)' (a person listed under the role they hold,
    the asker marked '(this person)'); `more` counts the names left out; `teams` is how many teams were looked at. Nobody named: parts is empty. Names, roles and teams only. */
export function leadersOf(subject, teamRows, q) {
  const mine = subject && Array.isArray(subject.teams) && subject.teams.length ? new Set(subject.teams.map(K)) : null;
  const rows = (Array.isArray(teamRows) ? teamRows : []).filter(t => t && K(t.team) && (!mine || mine.has(K(t.team))));
  const people = [];                                   // one entry for each (role, person)
  const at = new Map();
  for (const t of rows) {
    for (const col of ORDER) {
      const name = squeeze(leaderCell(t[col]));
      if (!name) continue;
      const key = col + '|' + K(name);
      if (!at.has(key)) { const e = { col, name, teams: [] }; at.set(key, e); people.push(e); }
      at.get(key).teams.push(squeeze(t.team));
    }
  }
  const asked = new Set(String(q == null ? '' : q).toUpperCase().match(/[A-Z]{3,}/g) || []);
  const me = subject && subject.name ? K(subject.name) : '';
  for (const e of people) { e.asked = K(e.name).split(/\s+/).some(w => w.length >= 3 && asked.has(w)); e.me = !!me && looseSame(e.name, me); }
  people.sort((a, b) => (b.asked - a.asked) || (ORDER.indexOf(a.col) - ORDER.indexOf(b.col)) || (b.teams.length - a.teams.length) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const shown = people.slice(0, LEADERS_MAX);
  return {
    parts: shown.map(e => ROLE_LABEL[e.col] + ': ' + e.name + (e.me ? ' (this person)' : '') + ' (' + teamsText(e.teams) + ')'),
    more: Math.max(0, people.length - shown.length),
    teams: rows.length,
  };
}

/** WHO THE NAMED PEOPLE ARE: { parts, more } for the model, or null when the question names nobody. `codeRows` are the sign-in codes' { name, role, teams } (never a code, a phone or a staff ID, and never
    a lost phone's row: claudian.js leaves those out), `names` the words namesAsked took, `teamRows` the Teams & Staff rows already read, `contacts` the two names typed in Settings. One person however
    many codes carry the name; the people with the most of the asked words only; those named on the asker's own teams first. A team's own shared code (its name is a team's) is nobody. */
export function peopleNamed(codeRows, names, subject, teamRows, contacts) {
  const asked = (Array.isArray(names) ? names : []).filter(Boolean);
  if (!asked.length) return null;
  const rows = Array.isArray(teamRows) ? teamRows : [];
  const teamNames = new Set(rows.map(t => nameWords(t && t.team).join(' ')).filter(Boolean));
  const found = new Map();                             // the words of a name, in any order -> one person
  let best = 0;
  for (const r of Array.isArray(codeRows) ? codeRows : []) {
    const name = squeeze((r && r.name) || '');
    const words = nameWords(name);
    if (!words.length || name.includes('\u00b7') || teamNames.has(words.join(' '))) continue;
    const n = asked.filter(w => words.includes(w)).length;
    if (!n || n < best) continue;
    if (n > best) { best = n; found.clear(); }
    const key = [...words].sort().join(' ');
    let p = found.get(key);
    if (!p) { p = { name, roles: [], teams: new Set(), all: false }; found.set(key, p); }
    const role = squeeze((r && r.role) || '');
    if (role && !p.roles.some(x => K(x) === K(role))) p.roles.push(role);
    const teams = Array.isArray(r && r.teams) ? r.teams.map(squeeze).filter(Boolean) : [];
    if (!teams.length) p.all = true; else for (const t of teams) p.teams.add(t);
  }
  const mine = subject && Array.isArray(subject.teams) && subject.teams.length ? new Set(subject.teams.map(K)) : null;
  const me = subject && subject.name ? squeeze(subject.name) : '';
  const people = [...found.values()].map(p => {
    const on = [];                                     // the asker's own teams this person is named on, a role at a time
    for (const col of ORDER) {
      const namesThem = t => { const n = squeeze(leaderCell(t[col])); return !!n && looseSame(n, p.name); };
      const teams = rows.filter(t => t && (!mine || mine.has(K(t.team))) && namesThem(t)).map(t => squeeze(t.team));
      if (teams.length) on.push(ROLE_LABEL[col] + ' of ' + teamsText(teams));
    }
    const z = zoneAnswer({ name: p.name, teams: p.all ? null : [...p.teams] }, rows);
    return { ...p, on, zone: z.zone ? 'zone ' + z.zone : z.zoneAll ? 'all zones' : '', me: !!me && looseSame(p.name, me) };
  });
  people.sort((a, b) => (b.on.length - a.on.length) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const shown = people.slice(0, NAMED_MAX);
  const parts = shown.map(p => p.name + (p.me ? ' (this person)' : '') + ': ' + [p.roles.join(' and ') || 'staff', p.zone, p.on.length ? 'named on your teams as ' + p.on.join(', ') : ''].filter(Boolean).join(', '));
  // the two contacts typed in Settings: a name asked about that is one of theirs is said to be it, unless the person found under that name already carries that role
  const c = contacts || {};
  for (const [name, label, is] of [[c.admin, 'the Admin', r => /ADMIN/.test(r)], [c.pmoData, 'PMO Data', r => /DATA/.test(r)]]) {
    const words = nameWords(name);
    if (!words.length || !asked.some(w => words.includes(w))) continue;
    const at = shown.findIndex(p => asked.some(w => nameWords(p.name).includes(w)) && p.roles.some(r => is(K(r))));
    if (at >= 0) parts[at] += ' (' + label + ', whom staff ask for codes)';
    else parts.push(name + ': ' + label + ', whom staff ask for codes');
  }
  return { parts, more: Math.max(0, people.length - shown.length) };
}

/** THE THREE LEADER ROLES A PERSON CAN BE SIGNED IN AS, and the column of Teams & Staff each stands in (the names portal-core.js `roleColumnOf` gives them: GMO, MANAGER, OPM and the two aliases it
    knows for them). A role that is not exactly one of these has no clash read for it: "AREA MANAGER" is not the Manager column, and a person who has no column is nobody the sheet could contradict. */
const OWN_COL = { GMO: 'gmo', OPM: 'opm', 'OPERATIONS MANAGER': 'opm', MANAGER: 'manager', 'BRANCH MANAGER': 'manager' };
/** How many teams and how many other names a clash line carries: the line says what is different, not the whole sheet. */
export const CLASH_TEAMS = 3, CLASH_NAMES = 2;

/** WHEN THE RECORD AND THE PERSON DISAGREE (the owner, 1 Dec 2026, handbook Part 187): a manager, signed in on his team, asked to change the name of "the previous manager" and was answered that the
    manager of his team is somebody else: the record was stated as if it were the truth about the person asking. "I expected you ask him if [his own name] is wrong." So when the person is signed in as a
    GMO, a manager or an OPM for teams whose Teams & Staff column for that role names somebody else (the same person is a name that is equal, or whose words are all in the other: looseSame, the leaders
    sync's own test), the helper is given the fact (CTX.clash) and says what the record holds; the system then adds, after the answer, the question and whom to ask (claudian.js clashNote).
    Only the person's OWN teams are looked at, only the three roles above, and only a name that differs: a team whose column is empty is "no leader named" (the LEADERS line already says so) and is
    not a clash. Names and teams only, from the rows the helper has read already: no read, nothing about a phone, a staff ID or a code. Returns null when there is nothing to say. */
export function clashOf(subject, teamRows) {
  const col = subject ? OWN_COL[K(subject.role).replace(/\s+/g, ' ')] : null;
  const me = subject && subject.name ? squeeze(subject.name) : '';
  if (!col || !me || !Array.isArray(subject.teams) || !subject.teams.length) return null;
  const mine = new Set(subject.teams.map(K));
  const byName = new Map();
  for (const t of Array.isArray(teamRows) ? teamRows : []) {
    if (!t || !mine.has(K(t.team))) continue;
    const name = squeeze(leaderCell(t[col]));
    if (!name || looseSame(name, me)) continue;
    const key = K(name);
    if (!byName.has(key)) byName.set(key, { name, teams: [] });
    byName.get(key).teams.push(squeeze(t.team));
  }
  if (!byName.size) return null;
  const all = [...byName.values()].sort((a, b) => (b.teams.length - a.teams.length) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const held = all.slice(0, CLASH_NAMES).map(h => ({ name: h.name, teams: h.teams.slice(0, CLASH_TEAMS) }));
  const teams = [...new Set(all.slice(0, CLASH_NAMES).flatMap(h => h.teams))].slice(0, CLASH_TEAMS);
  return { col, label: ROLE_LABEL[col], teams, held, more: Math.max(0, all.length - held.length) };
}

/** A contact's name as typed in Settings, made safe to hand on: letters, spaces, a dot, an apostrophe and a hyphen only (a first name; no digit, so no number can ride in it), forty characters at most. */
export function contactName(v) {
  return String(v == null ? '' : v).normalize('NFKC').replace(/<[^>]*>/g, ' ').replace(/[^\p{L}\p{M}\s.'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
}
/** The two names from the settings rows read by `loadCfg`: { pmoData, admin } ('' where none is typed). */
export function contactsOf(by) {
  const b = by || {};
  return { pmoData: contactName(b[CONTACT_KEYS.pmoData]), admin: contactName(b[CONTACT_KEYS.admin]) };
}
