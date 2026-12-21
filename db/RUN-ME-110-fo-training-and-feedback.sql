-- RUN-ME-110: two small tables, fo_training and fo_feedback. They change no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking, item 5: a new Training and Feedback tab for field officers, plus a separate FO Feedbacks tab.
-- fo_training is managements short training notes, read by every field officer on the Training tab of the system. Until 21 Dec 2026 that screen was a Mafunzo tab of HOPE Calls.
-- fo_feedback is one row for every piece of feedback an officer sends back from that same screen: their own team and name, from the handset
-- they are signed in on, never typed, a short category, their message, and which training note it was about, when there was one. Never
-- overwritten and never deleted by the app, the same as followup_comments and followup_photos are kept. status starts as New and is set to
-- Read only when a holder of the portals new FO Feedbacks tab opens it there.
-- UNTIL THIS FILE IS RUN the Training tab says so and names this file; nothing else on the phone or the portal changes.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints two rows saying the tables exist.
create table if not exists public.fo_training (id uuid primary key default gen_random_uuid(), title text not null, body text not null, is_on boolean not null default true, created_by text, created_at timestamptz not null default now(), updated_by text, updated_at timestamptz not null default now());
create index if not exists idx_fo_training_on on public.fo_training(is_on, created_at desc);
alter table public.fo_training enable row level security;
grant select, insert, update, delete on table public.fo_training to service_role;
create table if not exists public.fo_feedback (id uuid primary key default gen_random_uuid(), team text, officer_name text not null, category text, message text not null, training_id uuid, status text not null default 'New' check (status in ('New','Read')), ack_by text, ack_at timestamptz, created_at timestamptz not null default now());
create index if not exists idx_fo_feedback_team on public.fo_feedback(team, created_at desc);
create index if not exists idx_fo_feedback_status on public.fo_feedback(status, created_at desc);
alter table public.fo_feedback enable row level security;
grant select, insert, update, delete on table public.fo_feedback to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'fo_training') as fo_training_table_exists, exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'fo_feedback') as fo_feedback_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.fo_feedback; drop table if exists public.fo_training;
-- END OF RUN-ME-110
