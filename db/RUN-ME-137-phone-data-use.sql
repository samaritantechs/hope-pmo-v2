-- RUN-ME-137: one small table, phone_data_use, for the Bundle Reports tab. It changes no other row and no figure anywhere.
-- The owner, 24 Dec 2026: Am not yet seeing internet usage.
-- A phone was read only when somebody asked for minutes or MB from it, so most phones never showed. With this table each phone with auto updates allowed sends its own figures once a day.
-- One row for each sign-in, and the latest reading replaces the one before. It holds the name, role, team and zone of the sign-in, and the apps that used the most mobile data.
-- UNTIL THIS FILE IS RUN nothing changes: no phone is asked and no phone sends anything.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying the table exists.
create table if not exists public.phone_data_use (user_id text primary key, created_at timestamptz not null default now(), staff_id text, staff_name text not null, staff_role text, zone text, team text, data_usage jsonb not null);
alter table public.phone_data_use enable row level security;
grant select, insert, update on table public.phone_data_use to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'phone_data_use') as phone_data_use_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.phone_data_use;
-- END OF RUN-ME-137
