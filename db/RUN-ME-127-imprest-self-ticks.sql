-- RUN-ME-127: one small table, imprest_self_ticks, for the five self-assessment boxes of an imprest retirement. It changes no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking, item 16: imprest performance tied to points, with self-assessment checkboxes and an average shown to the requester.
-- A row is the boxes of one retirement: five characters, one for each box on the retirement form in the order it is drawn, 1 for a box the officer ticked and 0 for one left empty.
-- The boxes are optional. They are never a reason to refuse a retirement, and a retirement filed with none ticked leaves no row here. A trip with no row has no self-assessment, which is not a nought.
-- The imprest record that the request page and the approval pane show is worked out from these rows and from the admin check on the same trips. Nothing is paid, reduced or refused by it.
-- UNTIL THIS FILE IS RUN the retirement form does not draw the boxes and the record is worked out from the admin check alone. Nothing else changes.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying the table exists.
create table if not exists public.imprest_self_ticks (imprest_id uuid primary key references public.imprest_requests(id) on delete cascade, ticks text not null, filed_by text, filed_at timestamptz not null default now());
alter table public.imprest_self_ticks enable row level security;
grant select, insert on table public.imprest_self_ticks to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'imprest_self_ticks') as imprest_self_ticks_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.imprest_self_ticks;
-- END OF RUN-ME-127
