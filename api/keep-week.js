import { supabase } from './_lib/supabase.js';
import { withApi } from './_lib/auth.js';
import { keepLastWeek, lockOnAsk, keepRunningWeek } from './_lib/portal-core.js';

// GET /api/keep-week
// SAVES LAST WEEK'S FIGURES BY ITSELF (handbook Part 318; the owner, 24 Dec 2026). Asked by the nightly timer in vercel.json and, a while after
// sign-in, by the portal's own page. Nobody signs in: it takes nothing from the asker, answers no name and no figure, and does at most what
// opening the Weekly report on last week does, at most once in a few hours. A door of its own: nothing is added to /api/upload or /api/call.
// THE MONDAY LOCK IS MADE HERE (handbook Parts 352 and 356): from 04:00 East Africa time on a Monday the finished week's bonus figures are kept as
// they stood (the timer in vercel.json runs in that hour). ONLY THE TIMER LOCKS (the owner, 29 Dec 2026: "Pressing the foward and back weeks
// shouldnt lock points man ... only time can do that"): Vercel's timer names itself in the user agent; a page's ask keeps the record and locks
// nothing. It answers how many were locked, never a name or a figure.
// The timer also writes down the RUNNING week's team results, last (handbook Part 368): the phone's star card reads "this week" off them.
export const fromTimer = req => /^vercel-cron\//i.test(String((req && req.headers && req.headers['user-agent']) || ''));

export async function keepWeek(db, req, nowMs = Date.now()) {
  const kept = await keepLastWeek(db, nowMs);
  const lock = fromTimer(req) ? await lockOnAsk(db, nowMs) : { locked: 0 };
  if (fromTimer(req)) await keepRunningWeek(db, nowMs);
  return { ...kept, locked: lock.locked };
}

export default withApi(req => keepWeek(supabase, req));
