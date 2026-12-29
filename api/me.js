import fs from 'node:fs';
import { supabase } from './_lib/supabase.js';
import { authCodeResolvedPortal, linkedStaffName, withApi } from './_lib/auth.js';
import { isSystemOpen, isAdminUser } from './_lib/system-gate.js';
import { requireLinkAllowed, evidenceOf } from './_lib/link-gate.js';
import { requireOwnId } from './_lib/own-id.js';
import { canSwitchWorkspace } from './_lib/workspace.js';
import { withoutIdleApprovalTab } from './_lib/adv-approver.js';
import { zoneOfSignIn, ZONE_BUDGET_MS } from './_lib/zone.js';
import { cardFollowsCode } from './_lib/card-follows-code.js';
import { leaderStarsOfSignIn } from './_lib/stars.js';
import { lostSeen, lostShownName, LOST_SHOWN_ROLE, LOST_SHOWN_TEAM, WEEK_ASK, weekAsked, weekWord } from './_lib/lost-phone.js';

// GET /api/me?code=XXX
// Who is this code, and what may they open? The launcher (public/home.html) calls this to
// sign someone in once and then show only the tiles they can actually use -- so the same
// home screen works for a field officer, a team leader and an admin without three builds.
//
// `tabs` is the union of the code's own tabs and its role's tabs, matching how can() in
// _lib/auth.js resolves permissions -- one rule, not a second copy of it here.
export default withApi(async (req, res) => {
  /* Deliberately NOT behind the open/closed switch. This is how the launcher finds out who
     somebody is AND whether the system is open at all -- gate it and the closed message could
     never be drawn, only a bare "invalid code". */
  // The portal's door: an access code, or a team code signed in as the FIELD OFFICER role.
  const user = await authCodeResolvedPortal(req.query.code);
  /* A LOST PHONE'S CODE (lost-phone.js) IS SIGNED IN AND HOLDS NOTHING. The answer is a sign-in like any other, so the page keeps the code and
     the app goes on reporting where the phone is; it carries no tab, no real team, and no word that says the phone was reported lost (the
     name is shown without its mark and the role as a plain word). The ask itself is written down. */
  /* THE TURN OF THE WEEK (lost-phone.js, handbook Part 335). A page whose week has turned asks before it signs itself out (?wk=1). A lost phone's
     code is told to stay, on the answer it is given anyway; every other code is told to go, HERE, on what the sign-in has read to know who this
     is and before anything else is read, and the page then signs out exactly as it did before it asked. A request that does not ask is answered
     as before. */
  const weekQ = weekAsked(req.query[WEEK_ASK]);
  if (user.lost) {
    await lostSeen(supabase, user.code, { fn: 'me', req });
    return { name: lostShownName(user.name), role: LOST_SHOWN_ROLE, teams: [LOST_SHOWN_TEAM], teamCount: 1, readOnly: false, tabs: [],
      build: appBuild(), systemOpen: true, hopeLoanAvailable: false, can: { dashboard: true, upload: false, admin: false }, ui: await uiCadences(),
      ...(weekQ ? { week: weekWord(true) } : {}) };
  }
  if (weekQ) return { ok: false, week: weekWord(false) };
  /* WHERE IS THIS SIGN-IN COMING FROM (link-gate.js, handbook Part 182)? "so detect that at login" -- the owner, 30 Nov 2026. A role the admin
     picked in Settings does not sign in through the web link: it is refused HERE, at the sign-in itself, with words every sign-in box already
     shows (403, `appOnly`). An admin is never refused; the installed app is never refused; nothing picked, nobody is. One small settings read,
     kept half a minute, and none at all for a request that comes from the app. A lost phone's code was answered above and is never asked this. */
  await requireLinkAllowed(supabase, user, evidenceOf(req));
  const admin = isAdminUser(user);
  /* A CODE THAT SEVERAL PEOPLE SHARE IS SIGNED IN WITH EACH PERSON'S OWN STAFF ID (own-id.js, handbook Part 334): "prevent their sign in without ID"
     -- the owner, 26 Dec 2026; and EVERYBODY once the admin switches it on (Part 357): "from now on everyone uses their staff ID". Whoever is asked is
     refused HERE, beside the web-link rule and before anything else is read, when no staff ID came with the code, or one HR does not hold or has switched
     off, in words every sign-in box shows (401, `needId`). Nobody named and the switch off, nobody is asked: one small settings read, kept half a minute. */
  await requireOwnId(supabase, user);
  /* WHOSE ZONE, beside the name ("MARK II - \"LAKE ZONE\"") -- see _lib/zone.js for the rule.
     Asked for by the sign-in alone (?zone=1): the page's version checks call this route every
     few minutes and must go on reading exactly what they read. Started here and awaited at the
     end, so it runs beside the reads below and the sign-in is not a round trip slower for it. */
  let teamRowsSeen = null;                     // the team rows that one read answered with (inside its budget): for the rule that makes the HR card follow the code, below
  const zoneAsked = String(req.query.zone || '') === '1' ? zoneOfSignIn(supabase, user, ZONE_BUDGET_MS, rows => { teamRowsSeen = rows; }) : null;
  /* THE 5-STAR WIDGET, beside the name (handbook Part 213): "the 5 star rating already have
     their setting that needs no pilot" -- the owner, 12 Dec 2026. Rides the same ?zone=1 flag
     as the zone above -- it is the same moment, the real sign-in, not the page's own frequent
     version poll -- and the same shape: started here, awaited at the end, never a round trip
     slower for it, never a reason to fail or hold up the sign-in. Nothing of the ADMIN's own
     is measured (an all-teams GMO is not the admin, and reads the whole company's average,
     same as anybody else with teams: null); the admin's own sidebar shows no stars. */
  const starsAsked = (String(req.query.zone || '') === '1' && !admin)
    ? leaderStarsOfSignIn(supabase, user) : null;
  /* "Leaders (GMOs and managers) signing in by Staff ID, their names taken from HR" (the
     owner's own next-in-order report, 15 Dec 2026). Rides the SAME ?zone=1 flag as the two
     above, the real sign-in moment and never the page's frequent version poll: a leader who
     has typed their own staff ID once (leaderStaffIdSet below, or HOPE Calls' own register())
     has HR's current spelling shown here too, read fresh every sign-in so a correction on
     either side never needs a second step. linkedStaffName fails soft to null on a database
     that has not run db/RUN-ME-114, on no link, or on the linked record being gone or
     Inactive -- then the access code's own name keeps showing, exactly as it always has. */
  let linkedCard = null;                       // the live HR card behind this code, as that same read saw it: for the rule that makes the card follow the code, below
  const staffNameAsked = String(req.query.zone || '') === '1' ? linkedStaffName(user.code, supabase, card => { linkedCard = card; }) : null;
  /* The approval tab is for the people the routing makes approvers, whatever a role is ticked for
     (adv-approver.js): a department that has its own approver does not draw it for the rest.
     leaveappr reads the exact same routing (the owner's own order: the tunnels are advance's),
     so it is hidden from an idle holder the same way, not by a second rule. */
  const tabs = admin ? user.tabs : await withoutIdleApprovalTab(supabase, user,
    await withoutIdleApprovalTab(supabase, user, user.tabs), 'leaveappr');
  const open = admin || await isSystemOpen(supabase);
  const linkedName = staffNameAsked ? await staffNameAsked : null;
  /* THE HR CARD FOLLOWS THE CODE (card-follows-code.js, handbook Part 342): "when they login with correct Code or code and staff ID, the role sitting in db should
     update. Since I already gave them the code to use" -- the owner, 28 Dec 2026. The portal's sign-in is a login with a code too, so the record the code is LINKED
     to (never one found by a name) is brought into line here as well, by the WHOLE rule: the role, and the place of a role that is already right (a one-team
     manager's team, a manager's or a GMO's zone), exactly as at HOPE Calls' sign-in. NO READ IS ADDED TO THE SIGN-IN: the card rode the read that shows HR's
     name, and the teams rode the read that gives the zone beside the name (zoneOfSignIn hands on the rows it saw, `teamRowsSeen`); that read is collected here
     as it is at the reply below, so the sign-in waits for nothing it did not already wait for. Only where that read gave no rows (slower than its budget, or
     failed) and the role itself is about to be written are the teams asked for once more, to give the zone (`readTeams`); a place that could not be read is
     left as it is until the next sign-in. It never throws; the ADMIN role, a view-only code and a lost phone's code write nothing (the rule's own list); only
     behind ?zone=1, the real sign-in. A CODE THAT SEVERAL PEOPLE SHARE (own-id.js: `user.ownId`) is not asked here: a link left on such a code from before that
     rule names no one, and its people's cards are brought into line at HOPE Calls' sign-in, where each types their own staff ID. */
  if (linkedCard && !user.ownId) {
    if (zoneAsked) await zoneAsked;
    await cardFollowsCode(supabase, { card: linkedCard, code: { code: user.code, name: user.name, role: user.role, teams: user.teams }, door: 'portal',
      ...(teamRowsSeen ? { teamRows: teamRowsSeen } : {}),
      readTeams: async () => { const { data, error } = await supabase.from('teams').select('team, zone, gmo'); if (error) throw new Error(error.message); return data || []; } });
  }
  return {
    name: linkedName || user.name,
    role: user.role,
    teams: user.teams,                       // null = every team
    teamCount: user.teams ? user.teams.length : null,
    // A view-only code: the page does not offer, and does not quietly ask for, anything that writes (the Teams & Staff screen's leaders sync).
    readOnly: !!user.readOnly,
    // Signed in with a staff ID (own-id.js: a shared code's `ownId`, or `staffId` once everybody is asked, handbook Part 357): the page then keeps the pair it sent
    // (brand.js HOPEId). The name beside the sign-in is the PERSON's, as HR holds it for that staff ID, where the code names nobody (a shared code, a team's
    // code); a person's own code keeps its name. For showing, never for finding, as linkedName is.
    ...(user.ownId || user.staffId ? { ownId: true, ...((user.ownId || user.teamCode) && user.person && user.person.name ? { name: user.person.name } : {}) } : {}),
    ...(zoneAsked ? await zoneAsked : {}),   // zone: 'LAKE ZONE' or '', zones: [...] -- only when asked
    ...(starsAsked ? await starsAsked : {}), // stars: 1-5 or null, starsPct: a number or null -- only when asked, never for the admin
    tabs,
    /* The version of public/app.html this deployment is serving. The page compares it against
       its own stamp and reloads past the cache when it is behind -- see appBuild() above for
       the permission change that arrived on the server and not on the screen. */
    build: appBuild(),
    /* Whether the system side is open to everybody. An admin always sees it as open, because
       for them it is -- they are the ones who close it, and they have to be able to get back
       in and turn it on again. */
    systemOpen: open,
    /* Whether HOPE Loan's own nav items belong in this code's sidebar at all -- "i thout we
       killing the sandbox shotcut and having one flow from now on". There is no separate
       switch to draw any more: an admin, or a code ticked for at least one of HOPE Loan's
       tabs, simply finds its screens sitting in the SAME sidebar as everything else, gated
       item-by-item exactly like every HOPE PMO tab. False for anybody holding none of those
       tabs, and false even for an admin until the second database is configured -- so an
       officer is never told the sandbox exists, and a half-set-up deployment offers no door
       that leads nowhere. */
    hopeLoanAvailable: await canSwitchWorkspace(user),
    can: {
      // Closed, there is no portal to offer. The server refuses these routes too; this is only
      // so the launcher does not draw a door that will not open.
      dashboard: open,
      upload: open && tabs.includes('upload'),
      admin: tabs.includes('settings'),
    },
    /* THE THREE CADENCES THE PORTAL RUNS ON, which were numbers typed into the page.

       They ride along with sign-in because every user needs them and nobody but an admin may
       read the settings table. An officer cannot ask for settings; they can ask who they are,
       and this is part of who they are as far as the screen is concerned.

       Each is clamped to a range that keeps the app usable: a slide timer of one second, or a
       remembered screen that lasts an hour, is not a preference -- it is a broken portal that
       somebody has to be talked through undoing over the phone. */
    ui: await uiCadences(),
  };
});

/* =====================================================================================
   WHICH VERSION OF THE PAGE OUGHT TO BE ON THAT SCREEN.
   =====================================================================================
     "I logged in using a code of someone i didnt assign any nav and when entered through the
      switch found many of them, even if i refresh they are there"

   The server had already stopped granting those tabs. What was drawing them was an OLD COPY
   OF THE PAGE -- the one that still carried the ALWAYS list -- served out of the browser's or
   the WebView's cache. A permission change is the worst possible thing to have arrive late,
   because the screen is the only evidence anybody has that it arrived at all, and a stale page
   says the opposite of the truth with complete confidence.

   Refreshing is not a reliable answer: /dashboard is already sent no-cache and it still
   happened, which is what an Android WebView holding its own copy looks like. Nor is telling
   somebody to clear a browser cache on a phone -- this file's own reload button exists because
   that is not an answer.

   So the page is TOLD which version it should be, on the one request every session makes, and
   reloads itself past the cache when it is behind. public/app.html carries the stamp as a
   plain string and is served exactly as written, so reading it here is reading the same fact
   the page will report about itself -- there is no build step for the two to drift across.

   Read once per cold start through `new URL(..., import.meta.url)`, which is the form Vercel's
   file tracer follows -- a cwd-based path traces to nothing and would throw in production. A
   failure returns null and the page carries on exactly as it does today. */
let buildStamp;
function appBuild() {
  if (buildStamp !== undefined) return buildStamp;
  try {
    const src = fs.readFileSync(new URL('../public/app.html', import.meta.url), 'utf8');
    const m = src.match(/var BUILD = '([^']{1,40})'/);
    buildStamp = m ? m[1] : null;
  } catch (e) {
    buildStamp = null;
  }
  return buildStamp;
}

/* SECONDS PER SLIDE WHEN SETTINGS HOLDS NO PRESENT_SECONDS: 45.
   "change default slide seconds from 15 to 45 please" -- the owner, 24 Nov 2026 (handbook Part 146). A row PRESENT_SECONDS in
   Settings still wins over it, and the box on the Presentation tab over both. The page carries the same number for the moment
   before this answer is in (PRES_SECS_DEFAULT in public/app.html): test/present-seconds.test.mjs holds the two together. */
export const PRESENT_SECONDS_DEFAULT = 45;
export const clampNum = (raw, dflt, lo, hi) => {
  const n = parseInt(String(raw == null ? '' : raw).replace(/[^0-9]/g, ''), 10);
  return (!n || isNaN(n)) ? dflt : Math.max(lo, Math.min(hi, n));
};
export async function uiCadences(db = supabase) {
  const keys = ['PRESENT_SECONDS', 'REFRESH_SECONDS', 'HINT_INTERVAL', 'HINT_LIFETIME'];
  let rows = [];
  // A settings table that will not answer must not stop anybody signing in. The defaults are
  // the numbers that were hard-coded before (the slide seconds are 45 since 24 Nov, Part 146), so a
  // failure here reads exactly like a book with no such settings.
  try {
    const { data } = await db.from('settings').select('key, value').in('key', keys);
    rows = data || [];
  } catch (e) { /* fall through to defaults */ }
  const get = k => { const r = rows.find(x => x.key === k); return r && r.value; };
  return {
    presentSeconds: clampNum(get('PRESENT_SECONDS'), PRESENT_SECONDS_DEFAULT, 5, 300),
    refreshSeconds: clampNum(get('REFRESH_SECONDS'), 90, 10, 900),
    hintIntervalSeconds: clampNum(get('HINT_INTERVAL'), 240, 30, 3600),
    hintLifetimeSeconds: clampNum(get('HINT_LIFETIME'), 7, 3, 60),
  };
}
