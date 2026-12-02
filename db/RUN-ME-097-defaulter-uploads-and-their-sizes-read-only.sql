-- =====================================================================================
-- RUN-ME-097: EVERY DEFAULTERS UPLOAD THE BOOK HOLDS SINCE 24 NOV, AND HOW MANY ROWS EACH CARRIES.
-- READ-ONLY: changes nothing.
--
-- "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026
--
-- WHY. Until 2 Dec the Upload page could send ONE PART of a deck as the whole deck (docs/HANDOFF.md
-- Part 192): inside the app a second chosen file replaced the first, and a press of Upload while two
-- files were still being read sent the first file alone. The loan system gives at most 10,000 rows a
-- file, so a part alone is an upload of EXACTLY 10,000 rows, or a small one (the remainder).
-- WHAT IT PRINTS. One row for every upload of a defaulters deck still in the book (a day, a kind, the
-- batch its rows were written under), oldest day first: when it was uploaded (East Africa time), its
-- rows, its customers, its teams, its size against the largest upload of its kind in these days, and
-- whether it is the NEWEST of its day and kind (the screens read it for every team it names) or an
-- older one that a later upload replaced (the sweep removes those; one still listed has not been
-- swept yet, or names a team the newer upload does not).
-- HOW TO READ IT. No row says LOOK: no part was ever sent alone, nothing to do. A LOOK on a row that
-- says "newest": that day's book is short; if the day is today, upload its files again (all the parts
-- in ONE upload); for a past day, paste the answer in the chat.
-- THE DAYS. The line marked CHANGE names the first day. COST. A read of the deck rows of those days
-- through the snapshot_date index; nothing is written, nothing waits for it.
-- =====================================================================================
set local jit = off;

with win as (
select date '2026-11-24' as from_day      -- CHANGE: the first day to look at
),
u as (      -- one row for every upload: a day, a kind and the batch its rows were written under
select s.snapshot_date as day, s.snapshot_type as kind, coalesce(s.upload_batch::text, 'no batch id') as upload,
min(s.created_at) as first_row, max(s.created_at) as last_row,
count(*) as rows_n, count(distinct s.ref) as customers, count(distinct s.team) as teams
from public.defaulter_snapshots s
cross join win
where s.snapshot_date >= win.from_day
group by s.snapshot_date, s.snapshot_type, coalesce(s.upload_batch::text, 'no batch id')
),
v as (      -- beside each: the largest upload of its kind in these days, and its place among its day's uploads
select u.*,
max(u.rows_n) over (partition by u.kind) as largest,
row_number() over (partition by u.day, u.kind order by u.last_row desc, u.upload desc) as newest_first
from u
)
select to_char(v.day, 'YYYY-MM-DD Dy') as day,
v.kind,
to_char(v.first_row at time zone 'Africa/Dar_es_Salaam', 'DD Mon HH24:MI') as uploaded_eat,
v.rows_n as rows,
v.customers,
v.teams,
round(100.0 * v.rows_n / v.largest) || '%' as of_the_largest,
case when v.newest_first = 1 then 'newest' else 'replaced' end as standing,
case when v.rows_n = 10000 then 'LOOK: exactly 10,000 rows, the limit of one file of the loan system: probably the first part alone'
when v.rows_n < 0.6 * v.largest then 'LOOK: far fewer rows than the largest ' || v.kind || ' upload: probably a part alone'
when v.customers < v.rows_n then 'LOOK: ' || (v.rows_n - v.customers) || ' rows repeat a customer'
else '' end as look,
left(v.upload, 8) as upload
from v
order by v.day, case v.kind when 'initial' then 0 else 1 end, v.first_row, v.upload;
-- END OF RUN-ME-097 (read-only: the defaulters uploads the book holds, and their sizes)
