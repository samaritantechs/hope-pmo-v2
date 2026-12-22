-- RUN-ME-131: one small table, followup_visit_checks, for the Visit check tab. It changes no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking, item 24: a leader submits a photo of a defaulter visit, a role set in Settings ticks it for points, and more points come if the customer then pays.
-- The photos are the ones already taken with the camera on an imprest follow-up trip. A visit is every photo one trip holds of one customer.
-- A row says that somebody looked at a visit and verified it or rejected it, who looked, when, and an optional short note. It also keeps who took the photos, the team and the day.
-- From the week of the first visit somebody checks, only a verified visit counts towards points. Earlier weeks are counted as before, but a rejected visit never counts.
-- Running this file alone changes no figure. UNTIL IT IS RUN nothing can be verified and photos count as they do today.
-- Looking again changes the row. Undo removes it, so the visit waits again. No photo is touched.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying the table exists.
create table if not exists public.followup_visit_checks (imprest_id uuid not null, ref text not null, verdict text not null check (verdict in ('verified', 'rejected')), note text, taken_by text, team text, visit_day date not null, checked_by text not null, checked_at timestamptz not null default now(), primary key (imprest_id, ref));
create index if not exists followup_visit_checks_by_day on public.followup_visit_checks (visit_day);
create index if not exists followup_visit_checks_first on public.followup_visit_checks (checked_at);
alter table public.followup_visit_checks enable row level security;
grant select, insert, update, delete on table public.followup_visit_checks to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'followup_visit_checks') as followup_visit_checks_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.followup_visit_checks;
-- END OF RUN-ME-131
