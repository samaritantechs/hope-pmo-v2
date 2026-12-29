-- Releases the lock that opening a screen made on last week (21 to 27 December 2026), so that the 4 am job locks that week instead.
-- The owner, 29 Dec 2026: "Pressing the foward and back weeks shouldnt lock points man ... only time can do that". That week was locked on the
-- morning of 29 Dec when a screen asked for it, before the new ladders and the points by role were in. After this it is worked out live
-- again, and the next 4 am job locks it with the levels of that moment and the calls the phones have sent by then.
-- DO NOT RUN IT if that week has already been paid from the locked figures. Type the levels first: a level saved after this locks the week
-- at once. Run it before Monday 4 January: after that the week's calls are no longer in the call log.
-- Once only: a second run stops on "already exists" and changes nothing. It copies the rows first and prints still_locked, which should read 0
-- (above 0 means an admin pressed Lock again for that week: that lock is theirs and stays).
create table public.bonus_weeks_released_dec21 as select * from public.bonus_weeks where week_start = date '2026-12-21';
alter table public.bonus_weeks_released_dec21 enable row level security;
delete from public.bonus_weeks where week_start = date '2026-12-21' and locked_by = 'auto';
select count(*) as still_locked from public.bonus_weeks where week_start = date '2026-12-21';
-- UNDO, alone, in a new tab: delete from public.bonus_weeks where week_start = date '2026-12-21'; insert into public.bonus_weeks select * from public.bonus_weeks_released_dec21;
-- END OF FIX-release-week-of-21-dec-lock
