-- RUN-ME-104: one small table, accommodation_payouts. It changes no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking: finance manager will be granted accommodation tab and only get weekly list there that is automated.
-- Everything this feature judges by, the benchmark and the sales and collection and recovery figures of a week, already lives in Settings and performance_records.
-- This table holds only one fact this system had nowhere to put before: whether the accommodation of a week for a leader was already paid.
-- A row here means paid, with who marked it and when. No row means not paid yet. Marking a payout, or taking it back, is a plain write: a row inserted or deleted, never a figure recomputed.
-- UNTIL THIS FILE IS RUN the Accommodation report says so and names this file. The Accommodation tab of a leader needs none of this and works from the first deploy.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying the table exists.
create table if not exists public.accommodation_payouts (id uuid primary key default gen_random_uuid(), period_start date not null, role text not null, name text not null, paid_at timestamptz not null default now(), paid_by text, created_at timestamptz not null default now());
create unique index if not exists idx_accom_payouts_week on public.accommodation_payouts(period_start, role, name);
alter table public.accommodation_payouts enable row level security;
grant select, insert, update, delete on table public.accommodation_payouts to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'accommodation_payouts') as accommodation_payouts_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.accommodation_payouts;
-- END OF RUN-ME-104
