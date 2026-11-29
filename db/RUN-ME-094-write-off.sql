-- =====================================================================================
-- RUN-ME-094  WRITE-OFF: the cases of defaulters whose chronic date is more than 18 months old,
--             the reasons ticked on each, a comment, and the papers attached.
--
--   "I need a nav to list all defaulters who have their chronic date column more than last 18
--    months so that in the normal defaulter customer cards - people can choose/tick and add
--    custom comments to - so as to collect report of writing off defaulters from there. Also
--    one can add attachment."                          -- the owner, 29 Nov 2026
--
-- Whole file: new query, paste, Ctrl+A, Run. SAFE TO RE-RUN. Nothing else is touched.
--
--   writeoff_cases  one row for each customer (REF) somebody has ticked a reason for, commented
--                   on or attached a paper to. Name, team, arrears and chronic date are the
--                   customer's as they stood at the last save, so the report still reads when the
--                   customer has left the deck. reasons holds the numbers 1 to 7 ticked:
--                   1 death, 2 permanent disability, 3 demand notice, 4 debt collector,
--                   5 court case, 6 bankruptcy, 7 disappearance. The four confirmed_ columns stay
--                   empty until the admin confirms a write-off (the next change).
--   writeoff_files  the papers: a photo (JPEG or PNG) or a PDF, kept as text (base64) the way the
--                   imprest receipts are, at most five for a case, 600 KB each (the app checks).
--
-- UNTIL THIS IS RUN the Write-off tab lists the customers and says this file is missing; ticking
-- is refused with the same words. Nothing else in the portal, the call app or an upload changes.
-- UNDO: drop table public.writeoff_files; drop table public.writeoff_cases;
-- =====================================================================================
set lock_timeout = '5s';
set statement_timeout = '2min';

create table if not exists public.writeoff_cases (
ref text primary key,
team text,
full_name text,
contact text,
arrears numeric(14,2),
balance numeric(14,2),
chronic_date date,
reasons smallint[] not null default '{}' check (reasons <@ array[1,2,3,4,5,6,7]::smallint[]),
comment text check (char_length(comment) <= 4000),
marked_by text,
marked_at timestamptz not null default now(),
updated_by text,
updated_at timestamptz not null default now(),
confirmed_at timestamptz,
confirmed_by text,
confirmed_arrears numeric(14,2),
confirmed_note text check (char_length(confirmed_note) <= 1000)
);

create table if not exists public.writeoff_files (
id uuid primary key default gen_random_uuid(),
ref text not null references public.writeoff_cases(ref) on delete cascade,
name text not null check (char_length(name) between 1 and 160),
mime text not null check (mime in ('image/jpeg', 'image/png', 'application/pdf')),
bytes integer not null check (bytes between 1 and 1000000),
data text not null,
uploaded_by text,
uploaded_at timestamptz not null default now()
);

create index if not exists idx_writeoff_cases_team on public.writeoff_cases (team);
create index if not exists idx_writeoff_files_ref on public.writeoff_files (ref);

alter table public.writeoff_cases enable row level security;
alter table public.writeoff_files enable row level security;

select (select count(*) from public.writeoff_cases) as cases_now,
(select count(*) from public.writeoff_files) as files_now,
to_regclass('public.writeoff_cases') is not null as table_exists;
-- END OF RUN-ME-094
