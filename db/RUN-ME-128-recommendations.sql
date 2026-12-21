-- RUN-ME-128: one small table, recommendations, for the Recommendations tab. It changes no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking, item 17: a designated staff picks a person, a team or a zone, logs weaknesses by boxes and a comment, and what is logged feeds points and training needs.
-- A row is one recommendation: who it is about, the weakness boxes that were ticked, the comment, who logged it and when. A person is kept by the registry id and as the card read at that time, a team or a zone by its name.
-- It is what somebody saw, not a decision. It approves, reduces, refuses and pays nothing. The Training needs card of the tab and a column of the Points report are worked out from these rows.
-- A recommendation that is taken back stays here marked withdrawn, with who took it back and when. The screens never delete a row.
-- The same press of Save twice is one row: the page sends one number for each opening of its form, and the id of the row is made from it.
-- UNTIL THIS FILE IS RUN the Recommendations tab says so and names this file, and the Points report shows no weaknesses. Nothing else changes.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying the table exists.
create table if not exists public.recommendations (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), subject_kind text not null, subject_id text, subject_name text not null, subject_role text, zone text, team text, weaknesses text[] not null, remarks text, logged_by text not null, logged_role text, status text not null default 'active', withdrawn_by text, withdrawn_at timestamptz);
create index if not exists recommendations_by_day on public.recommendations (created_at desc);
create index if not exists recommendations_by_subject on public.recommendations (subject_kind, subject_name);
alter table public.recommendations enable row level security;
grant select, insert, update on table public.recommendations to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'recommendations') as recommendations_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.recommendations;
-- END OF RUN-ME-128
