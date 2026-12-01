import { gatedUser, gatedUserVia, withApi } from './_lib/auth.js';
import { supabase } from './_lib/supabase.js';
import { lostSeen } from './_lib/lost-phone.js';
import { evidenceOf, isAppBackgroundFn } from './_lib/link-gate.js';
import { portalApi } from './_lib/portal-core.js';
import { loanApi } from './_lib/loan-core.js';
import { workspaceFor, HOPELOAN, hopeLoanNotReadyMessage } from './_lib/workspace.js';

// POST /api/portal   { code, fn, args }
// Every read and write behind the portal (public/app.html) -- one route, one auth check, all
// team scoping enforced server-side inside _lib/portal-core.js (which is where the logic
// lives so the whole surface runs under npm test against a fake PostgREST client).
export default withApi(async (req, res) => {
  if (req.method !== 'POST') { const e = new Error('Method not allowed'); e.status = 405; throw e; }
  const { code, fn, args, workspace } = req.body || {};
  // Identity, the role's tabs merged in, and the admin's open/closed switch -- all three in
  // one place, so a new portal function cannot accidentally be reachable while the system is
  // closed. An admin passes the switch, which is how it ever gets turned back on.
  // And where the request comes from: a role picked in Settings does not come in through the web link (link-gate.js).
  // The three requests the installed app's own background code makes (its alert poller; its location service's position and month strip) are not pages
  // and say nothing of where they run: they are never asked, and pass the code and the open/closed switch exactly as before the rule (link-gate.js
  // APP_BACKGROUND_FNS).
  // A LOST PHONE'S CODE (lost-phone.js) passes this door by either road (`lostOk`) and is never asked where it comes from.
  const user = isAppBackgroundFn(fn) ? await gatedUser(code, { lostOk: true }) : await gatedUserVia(code, evidenceOf(req), { lostOk: true });
  /* What a lost phone's code asked for is written down first -- when, which function, from which network address -- and portalApi then answers
     its position report and refuses everything else. Nobody else reaches this line's read or its write. */
  if (user.lost) await lostSeen(supabase, user.code, { fn, req });
  /* WHICH DATABASE, DECIDED ONCE, HERE. Identity is always production -- an admin signs in
     with their real code against the real access_codes table -- and the workspace changes only
     what that identity then reads and writes. Anyone who is not an admin, and every request
     that does not name HOPE Loan outright, resolves to production; see _lib/workspace.js.
     The resolved name is echoed back so the screen can say plainly which book is on it. */
  const ws = await workspaceFor(user, workspace);
  /* ASKED FOR THE SANDBOX AND IT IS NOT THERE. Said out loud rather than silently serving
     production, because an admin who has just run the migration and sees the real book come
     back has no way to tell whether it worked. Only reachable by someone entitled to ask. */
  if (String(workspace || '').trim().toLowerCase() === HOPELOAN && ws.ready === false) {
    const e = new Error(hopeLoanNotReadyMessage()); e.status = 503; throw e;
  }
  /* TWO SEPARATE FUNCTION REGISTRIES, so a HOPE Loan screen and a HOPE PMO tab can never be
     called by naming the wrong `fn` from the wrong workspace -- loanApi only knows the
     origination pipeline's own names, and portalApi never runs against the sandbox client. */
  const out = ws.workspace === HOPELOAN ? await loanApi(ws.db, user, fn, args) : await portalApi(ws.db, user, fn, args);
  return { ...out, workspace: ws.workspace };
});
