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

   THE CODES. Who to ask for a team code, a leader's code or an access code is two first names the owner types in Settings (CLAUDIAN_CONTACT_PMO_DATA, CLAUDIAN_CONTACT_ADMIN): never
   in the repository. The helper states no code, ever (the prompt says so and the line carries no code).
   ===================================================================================== */
import { leaderCell } from './zone.js';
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
].join('|'), 'i');
const CODE_RE = /\b(?:access\s*codes?|team\s*codes?|leader\s*codes?|passcodes?|passwords?|codes?|log\s*in|login|sign\s*in|kodi|msimbo|misimbo|nenosiri|namba\s+ya\s+siri|kuingia)\b/i;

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
