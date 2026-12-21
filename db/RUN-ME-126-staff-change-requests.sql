-- RUN-ME-126: one small table, staff_change_requests, for the Staff changes tab and the requests card of the Hope Admin tab. It changes no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking, item 15: an HR shift and inactivation workflow, settable per role, that routes to Hope Admin for approval.
-- A row is one request: a leader asks that one staff be moved to another team, or switched off. It waits here until an approver says yes or no at the Hope Admin tab.
-- The request keeps who asked and why, which staff and what that staff card said at the time, the team asked for, who answered and when, and the note given. When a yes is applied it also keeps what the staff registry said just before, so a wrong yes can be put back by hand.
-- Only a yes changes the staff registry, and only the same boxes the staff script already changes: the status for a switch off, or the role team and the zone for a move. Access codes and the teams that decide commission are never touched by this.
-- One waiting request for one staff at a time is held by the index below, and the screens say so before they ask the database.
-- UNTIL THIS FILE IS RUN the Staff changes tab and the requests card at Hope Admin say so and name this file. The staff registry is never changed without a request row to say why.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying the table exists.
create table if not exists public.staff_change_requests (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), kind text not null, staff_id text not null, staff_name text, staff_role text, staff_zone text, to_team text, to_zone text, out_of_zone boolean not null default false, reason text, asked_by text not null, asked_role text, status text not null default 'pending', decided_by text, decided_at timestamptz, decision_note text, before_role text, before_zone text, before_status text);
create unique index if not exists staff_change_requests_one_waiting on public.staff_change_requests (staff_id) where status = 'pending';
create index if not exists staff_change_requests_by_asker on public.staff_change_requests (asked_by, created_at desc);
alter table public.staff_change_requests enable row level security;
grant select, insert, update, delete on table public.staff_change_requests to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'staff_change_requests') as staff_change_requests_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.staff_change_requests;
-- END OF RUN-ME-126
