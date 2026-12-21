-- RUN-ME-105: one small table, leader_onboarding. It changes no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking: new managers/GMOs need an appointment-letter PDF + training confirmation via a NEW Hope Admin tab, 2-Monday grace before it blocks Accommodation.
-- This table holds the two facts the Hope Admin tab needs that this system had nowhere to put before: a leaders own appointment letter, a PDF kept as text the way the write-off papers already are, and whether their training has been confirmed, by whom and when.
-- WHO IS NEW is read from team_holders, handbook Part 121, never typed by hand: a leader whose earliest-ever stretch of this role began BEFORE this feature shipped is never asked for either of the two, whatever this table holds for them -- the owner asked for new managers and GMOs, never the ones already in place.
-- UNTIL THIS FILE IS RUN the Hope Admin tab says so and names this file; Accommodation is never blocked by it, because the block needs this table to say onboarding is still missing, and a table that does not exist cannot say that.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying the table exists.
create table if not exists public.leader_onboarding (role text not null, name text not null, letter_mime text, letter_bytes integer, letter_data text, letter_uploaded_at timestamptz, training_confirmed boolean not null default false, training_confirmed_at timestamptz, training_confirmed_by text, created_at timestamptz not null default now(), primary key (role, name));
alter table public.leader_onboarding enable row level security;
grant select, insert, update, delete on table public.leader_onboarding to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'leader_onboarding') as leader_onboarding_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.leader_onboarding;
-- END OF RUN-ME-105
