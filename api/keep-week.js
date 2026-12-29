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
// Every ask also writes down the RUNNING week's team results, last (handbook Parts 368 and 369; the owner, 29 Dec 2026: "we expect the current week to be live counting too . not wait until the week is over"):
// the phone's star card reads a leader's "this week" off them, and the portal pages ask every ten minutes while they are on screen. At most once in ten minutes for everybody (one claim row in Settings), so
// however many ask, the work is done that often and no more. HOPE Calls still asks for nothing here, and /api/call and /api/upload gain nothing.
export const fromTimer = req => /^vercel-cron\//i.test(String((req && req.headers && req.headers['user-agent']) || ''));

export async function keepWeek(db, req, nowMs = Date.now()) {
  const kept = await keepLastWeek(db, nowMs);
  const lock = fromTimer(req) ? await lockOnAsk(db, nowMs) : { locked: 0 };
  const running = await keepRunningWeek(db, nowMs);
  return { ...kept, locked: lock.locked, running: running.written };
}

export default withApi(req => keepWeek(supabase, req));
