-- RUN-ME-107 -- imprest requests get a PURPOSE KIND and a SCOPE, and a frozen follow-up list.
-- The owner, 12 Dec 2026, item 3 of the standing order of that day: mark the purpose as training, boosting or followup; give a followup a customer list that never shrinks; let the destination and the training scope be any zone, any team or a single staff.
-- Read as ONE reusable idea, not four: the owner names the same three words, zone, team and a single person, for the destination and again for the training scope. Here it is one pair, scope_kind and scope_value, on every request. A plain trip, with no purpose_kind or with BOOSTING, may leave it blank and keep the old free-text destination exactly as it was. Say the word if the destination and the training scope were meant as two separate things.
-- EVERY COLUMN IS NULLABLE: an existing request, and a new one that names no purpose, reads exactly as it always has. Nothing here changes what any screen already shows.
-- imprest_followup_refs is APPEND-ONLY, like followup_comments and followup_photos, handbook Part 221: one row for every customer the chosen scope Expected Defaulters rotation handed out on the day THIS imprest was filed. Written ONCE, at submission, never again, so the list that never shrinks is true by construction, because nothing here ever deletes, updates or re-filters a row. Purely informational: no write-back to the real rotation, and no screen of the Defaulters Followup or Expected Defaulters family ever reads it.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row.
alter table public.imprest_requests add column if not exists purpose_kind text check (purpose_kind in ('TRAINING', 'BOOSTING', 'FOLLOWUP'));
alter table public.imprest_requests add column if not exists scope_kind text check (scope_kind in ('ZONE', 'TEAM', 'STAFF'));
alter table public.imprest_requests add column if not exists scope_value text;
create table if not exists public.imprest_followup_refs (id uuid primary key default gen_random_uuid(), imprest_id uuid not null references public.imprest_requests(id) on delete cascade, ref text not null, full_name text, team text, leader text, taken_at timestamptz not null default now());
create index if not exists idx_imp_followup_refs_imprest on public.imprest_followup_refs (imprest_id);
alter table public.imprest_followup_refs enable row level security;
grant select, insert on public.imprest_followup_refs to service_role;
select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'imprest_requests' and column_name = 'purpose_kind') as purpose_kind_column_exists, exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'imprest_followup_refs') as followup_refs_table_exists;
-- UNDO, alone, in a new tab: alter table public.imprest_requests drop column if exists purpose_kind; alter table public.imprest_requests drop column if exists scope_kind; alter table public.imprest_requests drop column if exists scope_value; drop table if exists public.imprest_followup_refs;
-- END OF RUN-ME-107
