-- =====================================================================================
--  A FIELD OFFICER SIGNS IN WITH THEIR OWN PHONE AND STAFF ID, NOT JUST THE TEAM'S CODE.
-- =====================================================================================
--
--   "First give the script before implementing anything... one will have to put a phone
--    number and ID so that they can logging... only active ones could login."
--   "The ID becomes get way to the same access as before but now everyonme can only get in
--    with their own"
--   "A team mismatch - update to new team / no settlement issue since the code they put is
--    of their current team"
--   "No passowrd means teamcode + id + phone (so all share the code but if we change code
--    those who dont have it cant login or lose access)"
--   "This login only applies to field officer role"
--     -- the owner
--
--  WHAT THIS ADDS: one column, call_users.staff_id, the staff_registry id HOPE Calls' own
--  register() has already verified (phone matched, status Active) the moment a field officer
--  signs in with their team code. Nothing else changes shape, and nothing is backfilled for
--  handsets already registered -- there is nothing TO backfill, since the column being new
--  means no earlier sign-in could ever have written it. The next time each handset signs in
--  (which happens on its own: a rotated team code, a new APK, a reinstall, or simply the owner
--  asking everyone to sign out and back in once) fills it.
--
--  WHAT IT IS FOR, so far: the Advance request screen (public/mod/advance.js, api/_lib/
--  portal-core.js advDeviceIdentity_) reads it, by the device id the request came from, to find
--  out WHICH of a team's officers is actually asking, so the name picker can be skipped and
--  nobody can file a request under a name that is not theirs.
--
--  RUN IT ANY TIME. One "add column if not exists" (instant, no table rewrite -- a null
--  default) and one index for the device_id lookup register() and the Advance screen both now
--  do -- call_users had no index on that column at all before this (uniqueness there is kept
--  by the application, not the database). Safe to re-run.
--
--  UNTIL THIS RUNS, NOTHING BREAKS: register() sheds the column off its own write the moment
--  the database refuses it (upsertSheddingCol_, api/_lib/call-core.js) and the sign-in succeeds
--  exactly as it did before this change; the Advance screen's device lookup (advDeviceIdentity_)
--  returns nothing found and the name picker draws exactly as it always has. Nothing is read
--  more often on /api/upload or /api/call than it already was.
-- =====================================================================================
set lock_timeout = '5s';
set statement_timeout = '2min';

alter table public.call_users
  add column if not exists staff_id text;

create index if not exists call_users_device_id_idx
  on public.call_users (device_id)
  where device_id is not null;

comment on column public.call_users.staff_id is
  'The staff_registry id HOPE Calls'' own register() verified (phone matched, status Active) at '
  'this handset''s last sign-in. Null for a leader''s handset, or for an officer who has not '
  'signed in again since this column was added.';

select count(*) as handsets, count(*) filter (where staff_id is not null) as with_staff_id,
  count(*) filter (where is_leader) as leader_handsets
from public.call_users;
