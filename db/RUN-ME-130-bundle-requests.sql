-- RUN-ME-130: one small table, bundle_requests, for the Bundle Report. It changes no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking, item 22: the Advance request screen also asks for minutes, MB or both, and the requests go to the accountants own Bundle Report tab to be ticked served or not served.
-- A row is one request of one kind: who it is for, minutes or MB, the amount, a note, who asked, and what became of it. A request for both is two rows, so the minutes can be served and the MB refused.
-- The row also keeps the apps that used the most data this month, as the phone read them when the request was made, so the accountants see what the data was spent on. It is a snapshot taken once and never updated.
-- An MB request whose biggest app is on the owner list of apps is kept here refused by the system, with the reason in words. An accountant can open it again.
-- Nothing here pays, approves or changes anything in the advance, the imprest or the points. It is a list of what people asked and what the accountants did.
-- One person has one OPEN request of each kind at a time. The unique index below holds that even when two presses arrive together.
-- The same press of Send twice is one row: the screen sends one number for each opening of its form, and the id of the row is made from it.
-- UNTIL THIS FILE IS RUN the request card and the Bundle Report say so and name this file. Nothing else changes.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying the table exists.
create table if not exists public.bundle_requests (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), staff_id text, staff_name text not null, staff_role text, zone text, team text, kind text not null, amount integer not null, note text, asked_by text not null, asked_role text, status text not null default 'open', auto boolean not null default false, reject_reason text, decided_by text, decided_at timestamptz, data_usage jsonb, top_app text, top_app_mb integer);
create index if not exists bundle_requests_by_day on public.bundle_requests (created_at desc);
create index if not exists bundle_requests_by_status on public.bundle_requests (status, created_at desc);
create unique index if not exists bundle_requests_one_open on public.bundle_requests (staff_id, kind) where status = 'open' and staff_id is not null;
alter table public.bundle_requests enable row level security;
grant select, insert, update on table public.bundle_requests to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'bundle_requests') as bundle_requests_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.bundle_requests;
-- END OF RUN-ME-130
