-- RUN-ME-138: one small table, bonus_weeks. It changes no other row and no figure anywhere.
-- The owner, 29 Dec 2026: each finished week of bonus amounts is locked on Monday, so a later change to the levels never changes it.
-- bonus_weeks: one row for a week and one of the two reports, points or accommodation, holding the figures of that week exactly as they stood when it was locked.
-- What was marked paid stays in points_payouts and accommodation_payouts, and the blacklist still applies to a locked week.
-- UNTIL THIS FILE IS RUN nothing is locked and the Weekly bonus screens work as before.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row: 1 means the table is there.
create table if not exists public.bonus_weeks (week_start date not null, kind text not null, locked_at timestamptz not null default now(), locked_by text, data jsonb not null, primary key (week_start, kind));
alter table public.bonus_weeks enable row level security;
grant select, insert, update, delete on table public.bonus_weeks to service_role;
select count(*) as bonus_weeks_table_exists from information_schema.tables where table_schema = 'public' and table_name = 'bonus_weeks';
-- UNDO, alone, in a new tab: drop table if exists public.bonus_weeks;
-- END OF RUN-ME-138
