-- RUN-ME-123: two small tables for the Points report of Finance. They change no other row and no figure anywhere.
-- The owner, 12 and 21 Dec 2026: pilot earned points for a week to find what bonus to set for each point, and the pilot must be complete.
-- points_call_weeks: the portfolio calls of one week for each officer, written down once. The call log is deleted after about two weeks, so this is the only record of a week once it is gone.
-- points_payouts: a row means that Finance marked the bonus of one person for one week as paid, with the level, the points and the amount that were owed at that moment. No row means not paid yet.
-- Every other fact of a week, the performance, the checklist and the pictures of an imprest trip, already lives in tables that keep it.
-- UNTIL THIS FILE IS RUN the Points report still answers from the live call board, and says that nothing can be kept and nothing marked paid, and it names this file.
-- RUN-ME-124, optional and run after this one, keeps each finished week of calls by itself every night.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row: 2 means both tables are there.
create table if not exists public.points_call_weeks (week_start date not null, name text not null, team text, pf_calls integer not null default 0, pf_dials integer not null default 0, talk_secs integer not null default 0, kept_at timestamptz not null default now(), primary key (week_start, name));
create table if not exists public.points_payouts (week_start date not null, role text not null, name text not null, level text, points integer, amount numeric, word text, paid_at timestamptz not null default now(), paid_by text, primary key (week_start, role, name));
alter table public.points_call_weeks enable row level security;
alter table public.points_payouts enable row level security;
grant select, insert, update, delete on table public.points_call_weeks to service_role;
grant select, insert, update, delete on table public.points_payouts to service_role;
select count(*) as points_tables_that_exist from information_schema.tables where table_schema = 'public' and table_name in ('points_call_weeks', 'points_payouts');
-- UNDO, alone, in a new tab, after the undo of RUN-ME-124 if that was run: drop table if exists public.points_call_weeks, public.points_payouts;
-- END OF RUN-ME-123
