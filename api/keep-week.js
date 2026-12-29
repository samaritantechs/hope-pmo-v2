import { supabase } from './_lib/supabase.js';
import { withApi } from './_lib/auth.js';
import { keepLastWeek, lockOnAsk } from './_lib/portal-core.js';

// GET /api/keep-week
// SAVES LAST WEEK'S FIGURES BY ITSELF (handbook Part 318; the owner, 24 Dec 2026). Asked by the nightly timer in vercel.json and, a while after
// sign-in, by the portal's own page. Nobody signs in: it takes nothing from the asker, answers no name and no figure, and does at most what
// opening the Weekly report on last week does, at most once in a few hours. A door of its own: nothing is added to /api/upload or /api/call.
// THE MONDAY LOCK IS ASKED HERE TOO (handbook Part 352): from 04:00 East Africa time on a Monday the finished week's bonus figures are kept as they stood
// (the timer in vercel.json runs in that hour, so it happens with nobody at a screen). It answers how
// many were locked, never a name or a figure.
export default withApi(async () => {
  const kept = await keepLastWeek(supabase);
  const lock = await lockOnAsk(supabase);
  return { ...kept, locked: lock.locked };
});
